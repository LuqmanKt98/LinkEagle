import { useEffect, useState, useCallback } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import Layout, { NewButton } from '../components/Layout';
import StatCard from '../components/StatCard';
import RangeToggle from '../components/RangeToggle';
import { ClicksLineChart, DeviceDonut } from '../components/charts';
import { PageLoader } from '../components/Spinner';
import LinkModal from '../components/LinkModal';
import { IconExternal } from '../components/icons';
import client, { apiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { formatNumber, formatPercent, timeAgo } from '../utils/format';

export default function Dashboard() {
  const toast = useToast();
  const navigate = useNavigate();
  const [range, setRange] = useState('30d');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [campaigns, setCampaigns] = useState([]);
  const [showCreate, setShowCreate] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data: overview } = await client.get(`/analytics/overview?range=${range}`);
      setData(overview);
    } catch (err) {
      toast.error(apiError(err, 'Failed to load dashboard'));
    } finally {
      setLoading(false);
    }
  }, [range, toast]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  // Poll for near-real-time updates while the dashboard is open.
  useEffect(() => {
    const id = setInterval(load, 20000);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    client.get('/campaigns').then(({ data: c }) => setCampaigns(c)).catch(() => {});
  }, []);

  const clicksLabel = range === '7d' ? '(7D)' : range === 'all' ? '(All)' : '(30D)';

  return (
    <Layout
      title="Dashboard"
      actions={<NewButton label="New" onClick={() => setShowCreate(true)} />}
    >
      {loading || !data ? (
        <PageLoader label="Loading dashboard…" />
      ) : (
        <div className="space-y-5">
          {/* Range selector */}
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Overview of your links and performance.</p>
            <RangeToggle value={range} onChange={setRange} />
          </div>

          {/* KPI cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard
              label="Total links"
              value={formatNumber(data.totals.links)}
              change={data.changes?.links}
              changeType="count"
            />
            <StatCard
              label={`Clicks ${clicksLabel}`}
              value={formatNumber(data.totals.clicks)}
              change={data.changes?.clicks}
            />
            <StatCard
              label="Conversions"
              value={formatNumber(data.totals.conversions)}
              change={data.changes?.conversions}
            />
            <StatCard
              label="Conv. rate"
              value={formatPercent(data.totals.conversionRate)}
              change={data.changes?.conversionRate}
              changeType="points"
            />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="card p-5 lg:col-span-2">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-semibold text-slate-800">Clicks over time</h3>
                <span className="text-xs font-medium text-slate-400">
                  {range === '7d' ? 'Last 7 days' : range === 'all' ? 'All time' : 'Last 30 days'}
                </span>
              </div>
              <ClicksLineChart data={data.clicksOverTime} />
            </div>

            <div className="card p-5">
              <h3 className="mb-4 font-semibold text-slate-800">Devices</h3>
              <DeviceDonut data={data.devices} />
            </div>
          </div>

          {/* Top links + recent activity */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="card overflow-hidden lg:col-span-2">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <h3 className="font-semibold text-slate-800">Top links</h3>
                <RouterLink to="/links" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
                  View all
                </RouterLink>
              </div>
              <TopLinksTable links={data.topLinks} onRow={(id) => navigate(`/links/${id}/analytics`)} />
            </div>

            <div className="card overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-4">
                <h3 className="font-semibold text-slate-800">Recent activity</h3>
              </div>
              <RecentActivity items={data.recentActivity} />
            </div>
          </div>
        </div>
      )}

      <LinkModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        campaigns={campaigns}
        onSaved={() => load()}
      />
    </Layout>
  );
}

function TopLinksTable({ links, onRow }) {
  if (!links?.length) {
    return <p className="px-5 py-8 text-center text-sm text-slate-400">No links yet.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-slate-400">
            <th className="px-5 py-3 font-semibold">Link</th>
            <th className="px-3 py-3 font-semibold">Campaign</th>
            <th className="px-3 py-3 text-right font-semibold">Clicks</th>
            <th className="px-3 py-3 text-right font-semibold">Conv.</th>
            <th className="px-5 py-3 text-right font-semibold">Rate</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {links.map((l) => (
            <tr
              key={l.id}
              onClick={() => onRow(l.id)}
              className="cursor-pointer transition hover:bg-slate-50"
            >
              <td className="px-5 py-3">
                <div className="font-semibold text-slate-800">{l.title}</div>
                <div className="font-mono text-xs text-brand-600">/{l.shortCode}</div>
              </td>
              <td className="px-3 py-3">
                {l.campaignName ? (
                  <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                    {l.campaignName}
                  </span>
                ) : (
                  <span className="text-xs text-slate-400">—</span>
                )}
              </td>
              <td className="px-3 py-3 text-right font-medium text-slate-700">{formatNumber(l.clicks)}</td>
              <td className="px-3 py-3 text-right text-slate-600">{formatNumber(l.conversions)}</td>
              <td className="px-5 py-3 text-right font-semibold text-emerald-600">
                {formatPercent(l.conversionRate)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RecentActivity({ items }) {
  if (!items?.length) {
    return <p className="px-5 py-8 text-center text-sm text-slate-400">No recent activity.</p>;
  }
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((item, i) => (
        <li key={i} className="flex items-center gap-3 px-5 py-3">
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
              item.type === 'conversion' ? 'bg-emerald-50 text-emerald-600' : 'bg-brand-50 text-brand-600'
            }`}
          >
            <IconExternal className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-700">{item.linkTitle}</p>
            <p className="text-xs text-slate-400">
              {item.type === 'conversion'
                ? `Conversion${item.value ? ` · $${item.value.toFixed(2)}` : ''}`
                : `Click · ${cap(item.device)}${item.country && item.country !== 'Unknown' ? ` · ${item.country}` : ''}`}
            </p>
          </div>
          <span className="shrink-0 text-xs text-slate-400">{timeAgo(item.timestamp)}</span>
        </li>
      ))}
    </ul>
  );
}

function cap(s) {
  if (!s) return 'Unknown';
  return s.charAt(0).toUpperCase() + s.slice(1);
}
