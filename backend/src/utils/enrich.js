const { UAParser } = require('ua-parser-js');
const geoip = require('geoip-lite');

/**
 * Parse a User-Agent string into device type, browser and OS.
 * Anything we cannot determine is returned as "Unknown".
 */
function parseUserAgent(userAgent) {
  const result = { deviceType: 'Unknown', browser: 'Unknown', os: 'Unknown' };
  if (!userAgent) return result;

  try {
    const parsed = new UAParser(userAgent).getResult();

    // ua-parser only sets device.type for mobile/tablet; treat the rest as desktop.
    if (parsed.device && parsed.device.type) {
      result.deviceType = parsed.device.type; // "mobile" | "tablet" | ...
    } else {
      result.deviceType = 'desktop';
    }

    if (parsed.browser && parsed.browser.name) result.browser = parsed.browser.name;
    if (parsed.os && parsed.os.name) result.os = parsed.os.name;
  } catch (_err) {
    // fall through to Unknown defaults
  }
  return result;
}

/**
 * Resolve a client IP to a country/city using the offline geoip-lite database.
 * No external network calls are made. Private/loopback IPs and misses return
 * "Unknown".
 */
function lookupLocation(ip) {
  const result = { country: 'Unknown', city: 'Unknown' };
  if (!ip) return result;

  // Normalise IPv4-mapped IPv6 addresses like "::ffff:1.2.3.4".
  const clean = ip.replace(/^::ffff:/, '');

  try {
    const geo = geoip.lookup(clean);
    if (geo) {
      if (geo.country) result.country = geo.country; // ISO code, e.g. "US"
      if (geo.city) result.city = geo.city;
    }
  } catch (_err) {
    // fall through to Unknown defaults
  }
  return result;
}

/**
 * Best-effort extraction of the real client IP from a request, honouring the
 * X-Forwarded-For header when present (first hop = original client).
 */
function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    return String(forwarded).split(',')[0].trim();
  }
  return req.socket?.remoteAddress || req.ip || '';
}

/**
 * Reduce a full referrer URL to its hostname (e.g. "youtube.com").
 * Empty/absent referrers become "direct".
 */
function normaliseReferrer(referrer) {
  if (!referrer) return 'direct';
  try {
    const { hostname } = new URL(referrer);
    return hostname.replace(/^www\./, '') || 'direct';
  } catch (_err) {
    // Not a full URL - store the raw value trimmed.
    return String(referrer).slice(0, 120) || 'direct';
  }
}

module.exports = {
  parseUserAgent,
  lookupLocation,
  getClientIp,
  normaliseReferrer,
};
