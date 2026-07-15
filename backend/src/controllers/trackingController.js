const mongoose = require('mongoose');
const Link = require('../models/Link');
const Click = require('../models/Click');
const Conversion = require('../models/Conversion');
const asyncHandler = require('../utils/asyncHandler');
const {
  parseUserAgent,
  lookupLocation,
  getClientIp,
  normaliseReferrer,
} = require('../utils/enrich');

// 1x1 transparent GIF used by the pixel conversion endpoint.
const PIXEL = Buffer.from(
  'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  'base64'
);

/**
 * GET /:code  (public)
 * Redirect the visitor to the destination URL and record a click.
 * Enrichment (device, browser, os, country, city, referrer) is best-effort;
 * anything unknown is stored as "Unknown" but the click is still recorded.
 * An unknown code returns 404 and records nothing.
 */
const redirectAndTrack = asyncHandler(async (req, res) => {
  const { code } = req.params;

  const link = await Link.findOne({ shortCode: code });
  if (!link) {
    return res.status(404).send(notFoundHtml(code));
  }

  // Enrich from the incoming request (never let this block the redirect).
  try {
    const ua = parseUserAgent(req.headers['user-agent']);
    const loc = lookupLocation(getClientIp(req));
    const referrer = normaliseReferrer(req.headers.referer || req.headers.referrer);

    await Click.create({
      linkId: link._id,
      userId: link.userId,
      timestamp: new Date(),
      deviceType: ua.deviceType,
      browser: ua.browser,
      os: ua.os,
      country: loc.country,
      city: loc.city,
      referrer,
    });
  } catch (err) {
    // Log but still redirect - tracking must never break the user experience.
    console.error('[track] failed to record click:', err.message);
  }

  return res.redirect(302, link.originalUrl);
});

/**
 * GET /api/convert/:code  (public)
 * Record a conversion for a link. Optional query params:
 *   ?value=<number>   monetary value of the conversion
 *   ?clickId=<id>     originating click to attribute to
 *   ?pixel=1          respond with a 1x1 gif instead of JSON (tracking pixel)
 * Unknown code returns 404 (or an empty pixel when pixel mode is requested).
 */
const recordConversion = asyncHandler(async (req, res) => {
  const { code } = req.params;
  const { value, clickId, pixel } = req.query;
  const wantsPixel = pixel === '1' || pixel === 'true';

  const link = await Link.findOne({ shortCode: code });
  if (!link) {
    if (wantsPixel) return sendPixel(res);
    return res.status(404).json({ message: 'Unknown short code' });
  }

  // Only attribute to a click if a valid ObjectId was supplied (ignore junk).
  const validClickId = clickId && mongoose.Types.ObjectId.isValid(clickId) ? clickId : null;

  const conversion = await Conversion.create({
    linkId: link._id,
    userId: link.userId,
    clickId: validClickId,
    value: Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : 0,
    timestamp: new Date(),
  });

  if (wantsPixel) return sendPixel(res);
  return res.status(201).json({
    message: 'Conversion recorded',
    conversion,
  });
});

function sendPixel(res) {
  res.set('Content-Type', 'image/gif');
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  return res.status(200).send(PIXEL);
}

function notFoundHtml(code) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Link not found</title>
<style>body{font-family:system-ui,Segoe UI,Arial,sans-serif;background:#0f172a;color:#e2e8f0;
display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center}
.card{max-width:420px;padding:32px}h1{font-size:56px;margin:0;color:#3b82f6}
p{color:#94a3b8;line-height:1.5}</style></head>
<body><div class="card"><h1>404</h1>
<p>The short link <strong>/${escapeHtml(code)}</strong> does not exist or has been removed.</p>
</div></body></html>`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

module.exports = { redirectAndTrack, recordConversion };
