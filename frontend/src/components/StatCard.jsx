import { formatPercent } from '../utils/format';

/**
 * A dashboard KPI tile: uppercase label, large value, and an optional change
 * badge. `change` may be a percentage (type "percent"), percentage points
 * ("points") or an absolute count ("count").
 */
export default function StatCard({ label, value, change, changeType = 'percent' }) {
  const hasChange = change !== null && change !== undefined;
  const positive = Number(change) >= 0;
  // "share" is a neutral proportion (e.g. top-country %), always shown green.
  const isShare = changeType === 'share';

  let changeText = '';
  if (hasChange) {
    if (isShare) changeText = `${change}%`;
    else if (changeType === 'count') changeText = `${positive ? '+' : ''}${change}`;
    else if (changeType === 'points') changeText = `${positive ? '+' : ''}${Number(change).toFixed(1)}`;
    else changeText = `${positive ? '+' : ''}${formatPercent(change)}`;
  }

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <span className="stat-label">{label}</span>
        {hasChange && (
          <span className={positive || isShare ? 'badge-up' : 'badge-down'}>{changeText}</span>
        )}
      </div>
      <p className="mt-2 text-2xl font-bold text-slate-900 md:text-3xl">{value}</p>
    </div>
  );
}
