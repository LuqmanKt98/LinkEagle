import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';
import { formatShortDate, formatNumber, compactNumber, colorAt } from '../utils/format';

/** Clicks-over-time area chart. data = [{ date, clicks }]. */
export function ClicksLineChart({ data = [], height = 260 }) {
  if (!data.length) {
    return <EmptyChart height={height} message="No click data for this period" />;
  }
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
        <defs>
          <linearGradient id="clicksFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563eb" stopOpacity={0.28} />
            <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f7" />
        <XAxis
          dataKey="date"
          tickFormatter={formatShortDate}
          tick={{ fontSize: 11, fill: '#94a3b8' }}
          tickLine={false}
          axisLine={false}
          minTickGap={24}
        />
        <YAxis
          tick={{ fontSize: 11, fill: '#94a3b8' }}
          tickLine={false}
          axisLine={false}
          tickFormatter={compactNumber}
          width={44}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          labelFormatter={(d) => formatShortDate(d)}
          formatter={(value) => [formatNumber(value), 'Clicks']}
        />
        <Area
          type="monotone"
          dataKey="clicks"
          stroke="#2563eb"
          strokeWidth={2.5}
          fill="url(#clicksFill)"
          dot={false}
          activeDot={{ r: 4 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Device donut. data = [{ name, count }]. */
export function DeviceDonut({ data = [], height = 220 }) {
  const total = data.reduce((s, d) => s + d.count, 0);
  if (!total) return <EmptyChart height={height} message="No device data" />;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
      <div className="relative" style={{ width: 170, height: 170 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="count"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={54}
              outerRadius={80}
              paddingAngle={2}
              stroke="none"
            >
              {data.map((entry, i) => (
                <Cell key={entry.name} fill={colorAt(i)} />
              ))}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [formatNumber(v), capitalize(n)]} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-lg font-bold text-slate-900">{compactNumber(total)}</span>
          <span className="text-xs text-slate-400">clicks</span>
        </div>
      </div>

      <ul className="w-full space-y-2 sm:w-auto">
        {data.map((entry, i) => {
          const pct = total ? Math.round((entry.count / total) * 100) : 0;
          return (
            <li key={entry.name} className="flex items-center gap-2 text-sm">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colorAt(i) }} />
              <span className="w-16 text-slate-500">{capitalize(entry.name)}</span>
              <span className="font-semibold text-slate-700">{pct}%</span>
              <span className="ml-auto text-slate-400">{formatNumber(entry.count)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Horizontal breakdown bars (top locations, referrers, browsers).
 * data = [{ name, count }]. labelFn optionally transforms the name.
 */
export function BreakdownList({ data = [], labelFn = (x) => x, limit = 5, emptyMessage = 'No data' }) {
  const rows = data.slice(0, limit);
  const max = rows.reduce((m, r) => Math.max(m, r.count), 0) || 1;

  if (!rows.length) {
    return <p className="py-6 text-center text-sm text-slate-400">{emptyMessage}</p>;
  }

  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.name} className="text-sm">
          <div className="mb-1 flex items-center justify-between">
            <span className="truncate text-slate-600">{labelFn(row.name)}</span>
            <span className="ml-2 shrink-0 font-semibold text-slate-700">{formatNumber(row.count)}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-brand-500"
              style={{ width: `${Math.max((row.count / max) * 100, 3)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function EmptyChart({ height, message }) {
  return (
    <div className="flex items-center justify-center text-sm text-slate-400" style={{ height }}>
      {message}
    </div>
  );
}

const tooltipStyle = {
  borderRadius: 10,
  border: '1px solid #e2e8f0',
  boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
  fontSize: 12,
};

function capitalize(s) {
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}
