import { useEffect, useState, useCallback } from 'react';
import StatCard from './StatCard';
import RangeToggle from './RangeToggle';
import { ClicksLineChart, DeviceDonut, BreakdownList } from './charts';
import { PageLoader } from './Spinner';
import { IconExternal } from './icons';
import client, { apiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { formatNumber, formatPercent, countryName } from '../utils/format';

/**
 * Full analytics view for a single link. Used by both the per-link page and the
 * Analytics page. Manages its own range state and polling.
 */
export default function LinkAnalyticsView({ linkId }) {
  const toast = useToast();
  const [range, setRange] = useState('30d');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!linkId) return;
    try {
      const { data: res } = await client.get(`/analytics/link/${linkId}?range=${range}`);
      setData(res);
    } catch (err) {
      toast.error(apiError(err, 'Failed to load analytics'));
    } finally {
      setLoading(false);
    }
  }, [linkId, range, toast]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  useEffect(() => {
    const id = setInterval(load, 20000);
    return () => clearInterval(id);
  }, [load]);

  if (loading || !data) return <PageLoader label="Loading analytics…" />;

  const { link, totals, changes, topCountry, topCountryShare } = data;

  return (
    <div className="space-y-5">
      {/* Link header */}
      <div className="card p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-slate-900">{link.title}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
              <a
                href={link.shortUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono text-brand-600 hover:underline"
              >
                /{link.shortCode}
                <IconExternal className="h-3 w-3" />
              </a>
              <span className="text-slate-300">→</span>
              <a
                href={link.originalUrl}
                target="_blank"
                rel="noreferrer"
                className="truncate text-slate-500 hover:text-slate-700"
              >
                {link.originalUrl}
              </a>
              {link.campaignName && (
                <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                  {link.campaignName}
                </span>
              )}
            </div>
          </div>
          <RangeToggle value={range} onChange={setRange} />
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Clicks" value={formatNumber(totals.clicks)} change={changes?.clicks} />
        <StatCard label="Conversions" value={formatNumber(totals.conversions)} change={changes?.conversions} />
        <StatCard label="Conv. rate" value={formatPercent(totals.conversionRate)} change={changes?.conversionRate} changeType="points" />
        <StatCard
          label="Top country"
          value={topCountry ? countryName(topCountry.name) : '—'}
          change={topCountry ? topCountryShare : null}
          changeType="share"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <h3 className="mb-2 font-semibold text-slate-800">Clicks over time</h3>
          <ClicksLineChart data={data.clicksOverTime} />
        </div>
        <div className="card p-5">
          <h3 className="mb-4 font-semibold text-slate-800">Device type</h3>
          <DeviceDonut data={data.devices} />
        </div>
      </div>

      {/* Breakdowns */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card p-5">
          <h3 className="mb-4 font-semibold text-slate-800">Top locations</h3>
          <BreakdownList data={data.countries} labelFn={countryName} limit={6} emptyMessage="No location data" />
        </div>
        <div className="card p-5">
          <h3 className="mb-4 font-semibold text-slate-800">Referrers</h3>
          <BreakdownList data={data.referrers} limit={6} emptyMessage="No referrer data" />
        </div>
        <div className="card p-5">
          <h3 className="mb-4 font-semibold text-slate-800">Browsers</h3>
          <BreakdownList data={data.browsers} limit={6} emptyMessage="No browser data" />
        </div>
      </div>
    </div>
  );
}
