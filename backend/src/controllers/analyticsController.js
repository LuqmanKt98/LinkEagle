const Link = require('../models/Link');
const Campaign = require('../models/Campaign');
const Click = require('../models/Click');
const Conversion = require('../models/Conversion');
const asyncHandler = require('../utils/asyncHandler');

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Translate a range keyword into concrete date boundaries plus the matching
 * "previous period" so we can compute change indicators.
 *   7d  -> last 7 days   vs the 7 days before
 *   30d -> last 30 days  vs the 30 days before
 *   all -> no lower bound, no comparison period
 */
function getDateRange(range) {
  const end = new Date();
  if (range === '7d') {
    return {
      start: new Date(end.getTime() - 7 * DAY_MS),
      end,
      prevStart: new Date(end.getTime() - 14 * DAY_MS),
      prevEnd: new Date(end.getTime() - 7 * DAY_MS),
    };
  }
  if (range === 'all') {
    return { start: null, end, prevStart: null, prevEnd: null };
  }
  // default: 30d
  return {
    start: new Date(end.getTime() - 30 * DAY_MS),
    end,
    prevStart: new Date(end.getTime() - 60 * DAY_MS),
    prevEnd: new Date(end.getTime() - 30 * DAY_MS),
  };
}

/** Build a { timestamp: {$gte,$lte} } filter fragment, or {} for all-time. */
function rangeFilter(start, end) {
  if (!start) return {};
  return { timestamp: { $gte: start, $lte: end } };
}

/** Percentage change between two numbers, guarding divide-by-zero and capping. */
function pctChange(current, previous) {
  if (previous === 0) return current > 0 ? 100 : 0;
  const v = Number((((current - previous) / previous) * 100).toFixed(1));
  return Math.max(-999, Math.min(999, v)); // safety cap for tiny denominators
}

/**
 * Zero-filled daily click series between an effective start and end.
 * `match` is the base filter (e.g. { userId } or { linkId }).
 */
async function dailyClickSeries(match, start, end) {
  let effectiveStart = start;
  if (!effectiveStart) {
    const first = await Click.findOne(match).sort({ timestamp: 1 }).select('timestamp').lean();
    effectiveStart = first ? new Date(first.timestamp) : new Date(end.getTime() - 30 * DAY_MS);
  }

  const agg = await Click.aggregate([
    { $match: { ...match, timestamp: { $gte: effectiveStart, $lte: end } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp', timezone: 'UTC' } },
        count: { $sum: 1 },
      },
    },
  ]);
  const byDay = Object.fromEntries(agg.map((a) => [a._id, a.count]));

  const series = [];
  const cursor = new Date(Date.UTC(
    effectiveStart.getUTCFullYear(),
    effectiveStart.getUTCMonth(),
    effectiveStart.getUTCDate()
  ));
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));

  let guard = 0;
  while (cursor <= lastDay && guard < 400) {
    const key = cursor.toISOString().slice(0, 10);
    series.push({ date: key, clicks: byDay[key] || 0 });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    guard += 1;
  }
  return series;
}

/** Group clicks by an arbitrary field into a sorted [{name, count}] breakdown. */
async function breakdown(match, field, start, end) {
  const agg = await Click.aggregate([
    { $match: { ...match, ...rangeFilter(start, end) } },
    { $group: { _id: `$${field}`, count: { $sum: 1 } } },
    { $sort: { count: -1 } },
  ]);
  return agg.map((a) => ({ name: a._id || 'Unknown', count: a.count }));
}

// ---------------------------------------------------------------------------
// GET /api/analytics/overview?range=7d|30d|all
// ---------------------------------------------------------------------------
const getOverview = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const range = req.query.range || '30d';
  const { start, end } = getDateRange(range);

  // Trend indicators compare the recent half of the selected window to the
  // earlier half. This is always well defined (both halves fall inside the
  // data) and avoids the "previous period is empty" blow-up you get when all
  // history sits inside a single window.
  let winStart = start;
  if (!winStart) {
    const firstClick = await Click.findOne({ userId }).sort({ timestamp: 1 }).select('timestamp').lean();
    winStart = firstClick ? new Date(firstClick.timestamp) : new Date(end.getTime() - 30 * DAY_MS);
  }
  const mid = new Date((winStart.getTime() + end.getTime()) / 2);

  const [
    totalLinks,
    clicksInRange,
    conversionsInRange,
    firstHalfClicks,
    secondHalfClicks,
    firstHalfConv,
    secondHalfConv,
    newLinksRecent,
  ] = await Promise.all([
    Link.countDocuments({ userId }),
    Click.countDocuments({ userId, ...rangeFilter(start, end) }),
    Conversion.countDocuments({ userId, ...rangeFilter(start, end) }),
    Click.countDocuments({ userId, timestamp: { $gte: winStart, $lt: mid } }),
    Click.countDocuments({ userId, timestamp: { $gte: mid, $lte: end } }),
    Conversion.countDocuments({ userId, timestamp: { $gte: winStart, $lt: mid } }),
    Conversion.countDocuments({ userId, timestamp: { $gte: mid, $lte: end } }),
    Link.countDocuments({ userId, createdAt: { $gte: mid, $lte: end } }),
  ]);

  const conversionRate = clicksInRange > 0
    ? Number(((conversionsInRange / clicksInRange) * 100).toFixed(1))
    : 0;
  const firstRate = firstHalfClicks > 0 ? (firstHalfConv / firstHalfClicks) * 100 : 0;
  const secondRate = secondHalfClicks > 0 ? (secondHalfConv / secondHalfClicks) * 100 : 0;

  const changes = {
    links: newLinksRecent, // links added in the recent half of the window
    clicks: pctChange(secondHalfClicks, firstHalfClicks),
    conversions: pctChange(secondHalfConv, firstHalfConv),
    conversionRate: Number((secondRate - firstRate).toFixed(1)), // percentage points
  };

  // Clicks over time (zero-filled daily series).
  const clicksOverTime = await dailyClickSeries({ userId }, start, end);

  // Device breakdown for the donut.
  const devices = await breakdown({ userId }, 'deviceType', start, end);

  // Top links within the selected range.
  const topAgg = await Click.aggregate([
    { $match: { userId, ...rangeFilter(start, end) } },
    { $group: { _id: '$linkId', clicks: { $sum: 1 } } },
    { $sort: { clicks: -1 } },
    { $limit: 5 },
  ]);
  const topLinkIds = topAgg.map((t) => t._id);
  const [topLinks, topConvAgg, campaigns] = await Promise.all([
    Link.find({ _id: { $in: topLinkIds } }).lean(),
    Conversion.aggregate([
      { $match: { userId, linkId: { $in: topLinkIds }, ...rangeFilter(start, end) } },
      { $group: { _id: '$linkId', count: { $sum: 1 } } },
    ]),
    Campaign.find({ userId }).select('name').lean(),
  ]);
  const linkMap = Object.fromEntries(topLinks.map((l) => [String(l._id), l]));
  const convMap = Object.fromEntries(topConvAgg.map((c) => [String(c._id), c.count]));
  const campaignMap = Object.fromEntries(campaigns.map((c) => [String(c._id), c.name]));

  const topLinksResult = topAgg
    .filter((t) => linkMap[String(t._id)])
    .map((t) => {
      const link = linkMap[String(t._id)];
      const conv = convMap[String(t._id)] || 0;
      return {
        id: link._id,
        title: link.title,
        shortCode: link.shortCode,
        campaignName: link.campaignId ? campaignMap[String(link.campaignId)] || null : null,
        clicks: t.clicks,
        conversions: conv,
        conversionRate: t.clicks > 0 ? Number(((conv / t.clicks) * 100).toFixed(1)) : 0,
      };
    });

  // Recent activity: latest clicks + conversions merged.
  const [recentClicks, recentConversions] = await Promise.all([
    Click.find({ userId }).sort({ timestamp: -1 }).limit(8).lean(),
    Conversion.find({ userId }).sort({ timestamp: -1 }).limit(6).lean(),
  ]);
  const involvedIds = [
    ...new Set([
      ...recentClicks.map((c) => String(c.linkId)),
      ...recentConversions.map((c) => String(c.linkId)),
    ]),
  ];
  const involvedLinks = await Link.find({ _id: { $in: involvedIds } }).select('title shortCode').lean();
  const titleMap = Object.fromEntries(involvedLinks.map((l) => [String(l._id), l.title]));

  const recentActivity = [
    ...recentClicks.map((c) => ({
      type: 'click',
      linkTitle: titleMap[String(c.linkId)] || 'Deleted link',
      device: c.deviceType,
      country: c.country,
      timestamp: c.timestamp,
    })),
    ...recentConversions.map((c) => ({
      type: 'conversion',
      linkTitle: titleMap[String(c.linkId)] || 'Deleted link',
      value: c.value,
      timestamp: c.timestamp,
    })),
  ]
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 8);

  return res.json({
    range,
    totals: {
      links: totalLinks,
      clicks: clicksInRange,
      conversions: conversionsInRange,
      conversionRate,
    },
    changes,
    clicksOverTime,
    devices,
    topLinks: topLinksResult,
    recentActivity,
  });
});

// ---------------------------------------------------------------------------
// GET /api/analytics/link/:id?range=...
// ---------------------------------------------------------------------------
const getLinkAnalytics = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const range = req.query.range || '30d';
  const { start, end } = getDateRange(range);

  const link = await Link.findOne({ _id: req.params.id, userId }).lean();
  if (!link) return res.status(404).json({ message: 'Link not found' });

  const match = { linkId: link._id };
  const campaign = link.campaignId
    ? await Campaign.findOne({ _id: link.campaignId, userId }).select('name').lean()
    : null;

  const [clicks, conversions, clicksOverTime, devices, countries, referrers, browsers] =
    await Promise.all([
      Click.countDocuments({ ...match, ...rangeFilter(start, end) }),
      Conversion.countDocuments({ ...match, ...rangeFilter(start, end) }),
      dailyClickSeries(match, start, end),
      breakdown(match, 'deviceType', start, end),
      breakdown(match, 'country', start, end),
      breakdown(match, 'referrer', start, end),
      breakdown(match, 'browser', start, end),
    ]);

  const conversionRate = clicks > 0 ? Number(((conversions / clicks) * 100).toFixed(1)) : 0;
  const topCountry = countries.length > 0 ? countries[0] : null;
  const topCountryShare = topCountry && clicks > 0
    ? Math.round((topCountry.count / clicks) * 100)
    : 0;

  // Trend badges: recent half of the window vs earlier half (see getOverview).
  let winStart = start;
  if (!winStart) {
    const firstClick = await Click.findOne(match).sort({ timestamp: 1 }).select('timestamp').lean();
    winStart = firstClick ? new Date(firstClick.timestamp) : new Date(end.getTime() - 30 * DAY_MS);
  }
  const mid = new Date((winStart.getTime() + end.getTime()) / 2);
  const [c1, c2, v1, v2] = await Promise.all([
    Click.countDocuments({ ...match, timestamp: { $gte: winStart, $lt: mid } }),
    Click.countDocuments({ ...match, timestamp: { $gte: mid, $lte: end } }),
    Conversion.countDocuments({ ...match, timestamp: { $gte: winStart, $lt: mid } }),
    Conversion.countDocuments({ ...match, timestamp: { $gte: mid, $lte: end } }),
  ]);
  const rate1 = c1 > 0 ? (v1 / c1) * 100 : 0;
  const rate2 = c2 > 0 ? (v2 / c2) * 100 : 0;
  const changes = {
    clicks: pctChange(c2, c1),
    conversions: pctChange(v2, v1),
    conversionRate: Number((rate2 - rate1).toFixed(1)),
  };

  const base = (process.env.SHORT_LINK_BASE_URL || 'http://localhost:5000').replace(/\/+$/, '');

  return res.json({
    range,
    link: {
      id: link._id,
      title: link.title,
      originalUrl: link.originalUrl,
      shortCode: link.shortCode,
      shortUrl: `${base}/${link.shortCode}`,
      campaignName: campaign ? campaign.name : null,
    },
    totals: { clicks, conversions, conversionRate },
    changes,
    topCountry,
    topCountryShare,
    clicksOverTime,
    devices,
    countries,
    referrers,
    browsers,
  });
});

// ---------------------------------------------------------------------------
// GET /api/analytics/campaign/:id?range=...
// ---------------------------------------------------------------------------
const getCampaignAnalytics = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const range = req.query.range || '30d';
  const { start, end } = getDateRange(range);

  const campaign = await Campaign.findOne({ _id: req.params.id, userId }).lean();
  if (!campaign) return res.status(404).json({ message: 'Campaign not found' });

  const links = await Link.find({ userId, campaignId: campaign._id }).lean();
  const linkIds = links.map((l) => l._id);

  const match = { linkId: { $in: linkIds } };
  const [clicks, conversions, clicksOverTime, perLinkClicks, perLinkConv] = await Promise.all([
    Click.countDocuments({ ...match, ...rangeFilter(start, end) }),
    Conversion.countDocuments({ ...match, ...rangeFilter(start, end) }),
    linkIds.length ? dailyClickSeries(match, start, end) : Promise.resolve([]),
    Click.aggregate([
      { $match: { ...match, ...rangeFilter(start, end) } },
      { $group: { _id: '$linkId', count: { $sum: 1 } } },
    ]),
    Conversion.aggregate([
      { $match: { ...match, ...rangeFilter(start, end) } },
      { $group: { _id: '$linkId', count: { $sum: 1 } } },
    ]),
  ]);

  const clickMap = Object.fromEntries(perLinkClicks.map((c) => [String(c._id), c.count]));
  const convMap = Object.fromEntries(perLinkConv.map((c) => [String(c._id), c.count]));

  const linksInCampaign = links
    .map((l) => {
      const c = clickMap[String(l._id)] || 0;
      const cv = convMap[String(l._id)] || 0;
      return {
        id: l._id,
        title: l.title,
        shortCode: l.shortCode,
        clicks: c,
        conversions: cv,
        conversionRate: c > 0 ? Number(((cv / c) * 100).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => b.clicks - a.clicks);

  const conversionRate = clicks > 0 ? Number(((conversions / clicks) * 100).toFixed(1)) : 0;

  return res.json({
    range,
    campaign: { id: campaign._id, name: campaign.name, description: campaign.description },
    totals: { links: links.length, clicks, conversions, conversionRate },
    clicksOverTime,
    linksInCampaign,
  });
});

module.exports = { getOverview, getLinkAnalytics, getCampaignAnalytics };
