// Display helpers shared across the app.

/** 1234567 -> "1,234,567" */
export function formatNumber(n) {
  if (n === null || n === undefined) return '0';
  return Number(n).toLocaleString('en-US');
}

/** Compact form: 18204 -> "18.2k", 1326 -> "1.3k", 940 -> "940" */
export function compactNumber(n) {
  if (n === null || n === undefined) return '0';
  const num = Number(n);
  if (Math.abs(num) >= 1000) {
    return `${(num / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(num);
}

/** 7.25 -> "7.3%" */
export function formatPercent(n, digits = 1) {
  if (n === null || n === undefined) return '0%';
  return `${Number(n).toFixed(digits)}%`;
}

/** ISO date string -> "Jul 3" */
export function formatShortDate(dateStr) {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** ISO timestamp -> relative "3m ago" / "2h ago" / "Jul 3" */
export function timeAgo(dateStr) {
  const d = new Date(dateStr);
  const diff = Date.now() - d.getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return 'just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ISO country code -> display name (covers the codes produced by seed + geoip).
const COUNTRY_NAMES = {
  US: 'United States',
  IN: 'India',
  GB: 'United Kingdom',
  DE: 'Germany',
  FR: 'France',
  CA: 'Canada',
  AU: 'Australia',
  BR: 'Brazil',
  JP: 'Japan',
  NL: 'Netherlands',
  ES: 'Spain',
  IT: 'Italy',
  Unknown: 'Unknown',
};

export function countryName(code) {
  if (!code) return 'Unknown';
  return COUNTRY_NAMES[code] || code;
}

/** Shorten a long URL for table display. */
export function shortenUrl(url, max = 28) {
  if (!url) return '';
  try {
    const u = new URL(url);
    const display = `${u.hostname.replace(/^www\./, '')}${u.pathname}`;
    return display.length > max ? `${display.slice(0, max)}…` : display;
  } catch (_e) {
    return url.length > max ? `${url.slice(0, max)}…` : url;
  }
}

/** Deterministic color from the shared chart palette by index. */
export const CHART_COLORS = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', '#ec4899'];

export function colorAt(i) {
  return CHART_COLORS[i % CHART_COLORS.length];
}
