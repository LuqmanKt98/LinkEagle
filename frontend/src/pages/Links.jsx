import { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Layout, { NewButton } from '../components/Layout';
import LinkModal from '../components/LinkModal';
import ConfirmDialog from '../components/ConfirmDialog';
import { PageLoader } from '../components/Spinner';
import { IconSearch, IconCopy, IconEdit, IconTrash, IconChart, IconExternal, IconPlus } from '../components/icons';
import client, { apiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { formatNumber, shortenUrl } from '../utils/format';

export default function Links() {
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [links, setLinks] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [campaignFilter, setCampaignFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const debounceRef = useRef();

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (campaignFilter !== 'all') params.set('campaign', campaignFilter);
      const { data } = await client.get(`/links?${params.toString()}`);
      setLinks(data);
    } catch (err) {
      toast.error(apiError(err, 'Failed to load links'));
    } finally {
      setLoading(false);
    }
  }, [search, campaignFilter, toast]);

  // Debounced reload on search / filter change.
  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(load, 250);
    return () => clearTimeout(debounceRef.current);
  }, [load]);

  useEffect(() => {
    client.get('/campaigns').then(({ data }) => setCampaigns(data)).catch(() => {});
  }, []);

  // Keep the URL ?search= in sync so the global search bar deep-links here.
  useEffect(() => {
    const current = searchParams.get('search') || '';
    if (current !== search) {
      const next = new URLSearchParams(searchParams);
      if (search.trim()) next.set('search', search.trim());
      else next.delete('search');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  async function copyShortLink(link) {
    try {
      await navigator.clipboard.writeText(link.shortUrl);
      toast.success('Short link copied');
    } catch (_e) {
      toast.error('Could not copy to clipboard');
    }
  }

  async function handleDelete() {
    await client.delete(`/links/${deleting._id}`);
    toast.success('Link deleted');
    setDeleting(null);
    load();
  }

  function openCreate() {
    setEditing(null);
    setModalOpen(true);
  }
  function openEdit(link) {
    setEditing(link);
    setModalOpen(true);
  }

  return (
    <Layout title="Links" actions={<NewButton label="New link" onClick={openCreate} />}>
      <div className="card overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              className="input pl-9"
              placeholder="Search by title or URL"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="input sm:w-52"
            value={campaignFilter}
            onChange={(e) => setCampaignFilter(e.target.value)}
          >
            <option value="all">All campaigns</option>
            <option value="none">No campaign</option>
            {campaigns.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
          <button className="btn-primary whitespace-nowrap sm:w-auto" onClick={openCreate}>
            <IconPlus className="h-4 w-4" /> New link
          </button>
        </div>

        {loading ? (
          <PageLoader label="Loading links…" />
        ) : links.length === 0 ? (
          <EmptyLinks hasFilter={Boolean(search) || campaignFilter !== 'all'} onCreate={openCreate} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-5 py-3 font-semibold">Title</th>
                  <th className="px-3 py-3 font-semibold">Short link</th>
                  <th className="px-3 py-3 font-semibold">Destination</th>
                  <th className="px-3 py-3 font-semibold">Campaign</th>
                  <th className="px-3 py-3 text-right font-semibold">Clicks</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {links.map((link) => (
                  <tr key={link._id} className="transition hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <div className="font-semibold text-slate-800">{link.title}</div>
                    </td>
                    <td className="px-3 py-3">
                      <a
                        href={link.shortUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-xs font-medium text-brand-600 hover:underline"
                      >
                        /{link.shortCode}
                        <IconExternal className="h-3 w-3" />
                      </a>
                    </td>
                    <td className="px-3 py-3 text-slate-500">
                      <a href={link.originalUrl} target="_blank" rel="noreferrer" className="hover:text-slate-700" title={link.originalUrl}>
                        {shortenUrl(link.originalUrl)}
                      </a>
                    </td>
                    <td className="px-3 py-3">
                      {link.campaignName ? (
                        <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                          {link.campaignName}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-medium text-slate-700">
                      {formatNumber(link.clicks)}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <IconButton title="View analytics" onClick={() => navigate(`/links/${link._id}/analytics`)}>
                          <IconChart className="h-4 w-4" />
                        </IconButton>
                        <IconButton title="Copy short link" onClick={() => copyShortLink(link)}>
                          <IconCopy className="h-4 w-4" />
                        </IconButton>
                        <IconButton title="Edit" onClick={() => openEdit(link)}>
                          <IconEdit className="h-4 w-4" />
                        </IconButton>
                        <IconButton title="Delete" danger onClick={() => setDeleting(link)}>
                          <IconTrash className="h-4 w-4" />
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <LinkModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        link={editing}
        campaigns={campaigns}
        onSaved={() => load()}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete link"
        message={`Delete "${deleting?.title}"? This also removes its click and conversion history. This cannot be undone.`}
        confirmLabel="Delete link"
      />
    </Layout>
  );
}

function IconButton({ children, title, onClick, danger }) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`rounded-md p-1.5 transition ${
        danger
          ? 'text-slate-400 hover:bg-red-50 hover:text-red-600'
          : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
      }`}
    >
      {children}
    </button>
  );
}

function EmptyLinks({ hasFilter, onCreate }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        <IconChart className="h-6 w-6" />
      </div>
      <p className="font-semibold text-slate-700">{hasFilter ? 'No links match your search' : 'No links yet'}</p>
      <p className="mt-1 text-sm text-slate-400">
        {hasFilter ? 'Try a different search or filter.' : 'Create your first short link to start tracking clicks.'}
      </p>
      {!hasFilter && (
        <button className="btn-primary mt-4" onClick={onCreate}>
          <IconPlus className="h-4 w-4" /> New link
        </button>
      )}
    </div>
  );
}
