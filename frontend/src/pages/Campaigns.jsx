import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import CampaignModal from '../components/CampaignModal';
import ConfirmDialog from '../components/ConfirmDialog';
import { ClicksLineChart } from '../components/charts';
import { PageLoader } from '../components/Spinner';
import { IconPlus, IconEdit, IconTrash } from '../components/icons';
import client, { apiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { formatNumber, formatPercent } from '../utils/format';

const CARD_ACCENTS = ['border-t-brand-500', 'border-t-violet-500', 'border-t-emerald-500', 'border-t-amber-500', 'border-t-rose-500'];

export default function Campaigns() {
  const toast = useToast();
  const navigate = useNavigate();

  const [campaigns, setCampaigns] = useState([]);
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null); // campaign id or 'unassigned'
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [{ data: camps }, { data: allLinks }] = await Promise.all([
        client.get('/campaigns'),
        client.get('/links'),
      ]);
      setCampaigns(camps);
      setLinks(allLinks);
      setSelected((prev) => {
        if (prev && (prev === 'unassigned' || camps.some((c) => c._id === prev))) return prev;
        return camps.length ? camps[0]._id : 'unassigned';
      });
    } catch (err) {
      toast.error(apiError(err, 'Failed to load campaigns'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Load detail for the selected campaign (real campaigns use the analytics endpoint).
  useEffect(() => {
    async function loadDetail() {
      if (!selected) return;
      if (selected === 'unassigned') {
        setDetail(null);
        return;
      }
      setDetailLoading(true);
      try {
        const { data } = await client.get(`/analytics/campaign/${selected}?range=30d`);
        setDetail(data);
      } catch (_e) {
        setDetail(null);
      } finally {
        setDetailLoading(false);
      }
    }
    loadDetail();
  }, [selected]);

  const unassignedLinks = links.filter((l) => !l.campaignId);
  const unassigned = {
    _id: 'unassigned',
    name: 'Unassigned',
    linkCount: unassignedLinks.length,
    clicks: unassignedLinks.reduce((s, l) => s + (l.clicks || 0), 0),
    conversions: unassignedLinks.reduce((s, l) => s + (l.conversions || 0), 0),
  };
  unassigned.conversionRate = unassigned.clicks > 0
    ? Number(((unassigned.conversions / unassigned.clicks) * 100).toFixed(1))
    : 0;

  const allCards = [...campaigns, unassigned];

  async function handleDelete() {
    await client.delete(`/campaigns/${deleting._id}`);
    toast.success('Campaign deleted; its links were unassigned');
    setDeleting(null);
    if (selected === deleting._id) setSelected('unassigned');
    loadData();
  }

  const selectedCampaign = campaigns.find((c) => c._id === selected);

  return (
    <Layout
      title="Campaigns"
      actions={
        <button className="btn-primary" onClick={() => { setEditing(null); setModalOpen(true); }}>
          <IconPlus className="h-4 w-4" /> Campaign
        </button>
      }
    >
      {loading ? (
        <PageLoader label="Loading campaigns…" />
      ) : (
        <div className="space-y-5">
          <p className="text-sm text-slate-500">
            {campaigns.length} campaign{campaigns.length === 1 ? '' : 's'}
          </p>

          {/* Campaign summary cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {allCards.map((c, i) => {
              const isUnassigned = c._id === 'unassigned';
              const isSelected = selected === c._id;
              return (
                <div
                  key={c._id}
                  onClick={() => setSelected(c._id)}
                  className={`card cursor-pointer border-t-4 p-5 transition ${CARD_ACCENTS[i % CARD_ACCENTS.length]} ${
                    isSelected ? 'ring-2 ring-brand-200' : 'hover:shadow-md'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="min-w-0">
                      <h3 className="truncate font-bold text-slate-900">{c.name}</h3>
                      <p className="text-xs text-slate-400">{formatNumber(c.linkCount)} links</p>
                    </div>
                    {!isUnassigned && (
                      <div className="flex items-center gap-1">
                        <button
                          title="Edit"
                          onClick={(e) => { e.stopPropagation(); setEditing(c); setModalOpen(true); }}
                          className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                        >
                          <IconEdit className="h-4 w-4" />
                        </button>
                        <button
                          title="Delete"
                          onClick={(e) => { e.stopPropagation(); setDeleting(c); }}
                          className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                        >
                          <IconTrash className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <Metric label="Clicks" value={formatNumber(c.clicks)} />
                    <Metric label="Conv." value={formatNumber(c.conversions)} />
                    <Metric label="Rate" value={formatPercent(c.conversionRate)} accent />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Detail panel */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="card p-5 lg:col-span-2">
              <h3 className="mb-2 font-semibold text-slate-800">
                {selected === 'unassigned' ? 'Unassigned' : selectedCampaign?.name || 'Campaign'} — performance
              </h3>
              {selected === 'unassigned' ? (
                <div className="flex h-64 items-center justify-center text-sm text-slate-400">
                  Assign these links to a campaign to see aggregated performance.
                </div>
              ) : detailLoading ? (
                <PageLoader label="Loading…" />
              ) : (
                <ClicksLineChart data={detail?.clicksOverTime || []} />
              )}
            </div>

            <div className="card overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-4">
                <h3 className="font-semibold text-slate-800">Links in campaign</h3>
              </div>
              <LinksInCampaign
                items={
                  selected === 'unassigned'
                    ? unassignedLinks.map((l) => ({
                        id: l._id,
                        title: l.title,
                        shortCode: l.shortCode,
                        clicks: l.clicks,
                      }))
                    : detail?.linksInCampaign || []
                }
                onOpen={(id) => navigate(`/links/${id}/analytics`)}
              />
            </div>
          </div>
        </div>
      )}

      <CampaignModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        campaign={editing}
        onSaved={() => loadData()}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete campaign"
        message={`Delete "${deleting?.name}"? Its links will be kept but unassigned from this campaign.`}
        confirmLabel="Delete campaign"
      />
    </Layout>
  );
}

function Metric({ label, value, accent }) {
  return (
    <div>
      <p className="stat-label">{label}</p>
      <p className={`text-sm font-bold ${accent ? 'text-emerald-600' : 'text-slate-800'}`}>{value}</p>
    </div>
  );
}

function LinksInCampaign({ items, onOpen }) {
  if (!items?.length) {
    return <p className="px-5 py-8 text-center text-sm text-slate-400">No links in this campaign.</p>;
  }
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((l) => (
        <li
          key={l.id}
          onClick={() => onOpen(l.id)}
          className="flex cursor-pointer items-center gap-3 px-5 py-3 transition hover:bg-slate-50"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-brand-500" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-700">{l.title}</p>
            <p className="font-mono text-xs text-brand-600">/{l.shortCode}</p>
          </div>
          <span className="shrink-0 text-sm font-semibold text-slate-700">{formatNumber(l.clicks)}</span>
        </li>
      ))}
    </ul>
  );
}
