const Link = require('../models/Link');
const Campaign = require('../models/Campaign');
const Click = require('../models/Click');
const Conversion = require('../models/Conversion');
const asyncHandler = require('../utils/asyncHandler');
const { generateUniqueShortCode, isValidAlias, isReservedAlias } = require('../utils/shortCode');

/** Build the full, clickable short URL from a code. */
function buildShortUrl(code) {
  const base = (process.env.SHORT_LINK_BASE_URL || 'http://localhost:5000').replace(/\/+$/, '');
  return `${base}/${code}`;
}

/** Basic URL sanity check - must be http(s) and parseable. */
function isValidUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch (_err) {
    return false;
  }
}

/** Attach shortUrl + click/conversion counts to a plain link object. */
async function decorateLinks(links, userId) {
  if (links.length === 0) return [];
  const linkIds = links.map((l) => l._id);

  const [clickAgg, convAgg, campaigns] = await Promise.all([
    Click.aggregate([
      { $match: { userId, linkId: { $in: linkIds } } },
      { $group: { _id: '$linkId', count: { $sum: 1 } } },
    ]),
    Conversion.aggregate([
      { $match: { userId, linkId: { $in: linkIds } } },
      { $group: { _id: '$linkId', count: { $sum: 1 } } },
    ]),
    Campaign.find({ userId }).select('name').lean(),
  ]);

  const clicks = Object.fromEntries(clickAgg.map((c) => [String(c._id), c.count]));
  const convs = Object.fromEntries(convAgg.map((c) => [String(c._id), c.count]));
  const campaignNames = Object.fromEntries(campaigns.map((c) => [String(c._id), c.name]));

  return links.map((l) => {
    const clickCount = clicks[String(l._id)] || 0;
    const conversionCount = convs[String(l._id)] || 0;
    return {
      ...l,
      shortUrl: buildShortUrl(l.shortCode),
      campaignName: l.campaignId ? campaignNames[String(l.campaignId)] || null : null,
      clicks: clickCount,
      conversions: conversionCount,
      conversionRate: clickCount > 0 ? Number(((conversionCount / clickCount) * 100).toFixed(1)) : 0,
    };
  });
}

/**
 * GET /api/links
 * Supports ?search= (title or original URL) and ?campaign=<id|none>.
 */
const listLinks = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { search, campaign } = req.query;

  const query = { userId };

  if (search && search.trim()) {
    const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ title: rx }, { originalUrl: rx }];
  }

  if (campaign) {
    if (campaign === 'none') query.campaignId = null;
    else if (campaign !== 'all') query.campaignId = campaign;
  }

  const links = await Link.find(query).sort({ createdAt: -1 }).lean();
  const decorated = await decorateLinks(links, userId);
  return res.json(decorated);
});

/** GET /api/links/:id - single link with counts (owner only). */
const getLink = asyncHandler(async (req, res) => {
  const link = await Link.findOne({ _id: req.params.id, userId: req.user._id }).lean();
  if (!link) return res.status(404).json({ message: 'Link not found' });
  const [decorated] = await decorateLinks([link], req.user._id);
  return res.json(decorated);
});

/** POST /api/links - create a short link. */
const createLink = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { title, originalUrl, customAlias, campaignId } = req.body;

  if (!title || !title.trim()) {
    return res.status(400).json({ message: 'Title is required' });
  }
  if (!originalUrl || !isValidUrl(originalUrl.trim())) {
    return res.status(400).json({ message: 'A valid destination URL (http/https) is required' });
  }

  // Validate the campaign belongs to the user, if provided.
  let resolvedCampaignId = null;
  if (campaignId) {
    const camp = await Campaign.findOne({ _id: campaignId, userId });
    if (!camp) return res.status(400).json({ message: 'Selected campaign does not exist' });
    resolvedCampaignId = camp._id;
  }

  // Resolve the short code: custom alias (validated + unique) or generated.
  let shortCode;
  let alias = null;
  if (customAlias && customAlias.trim()) {
    const candidate = customAlias.trim();
    if (!isValidAlias(candidate)) {
      return res.status(400).json({
        message: 'Custom alias must be 3-40 characters: letters, numbers, hyphen or underscore only',
      });
    }
    if (isReservedAlias(candidate)) {
      return res.status(400).json({ message: 'That alias is reserved. Please choose another.' });
    }
    const taken = await Link.exists({ shortCode: candidate });
    if (taken) {
      return res.status(409).json({ message: 'That custom alias is already taken' });
    }
    shortCode = candidate;
    alias = candidate;
  } else {
    shortCode = await generateUniqueShortCode();
  }

  const link = await Link.create({
    userId,
    title: title.trim(),
    originalUrl: originalUrl.trim(),
    shortCode,
    customAlias: alias,
    campaignId: resolvedCampaignId,
  });

  const [decorated] = await decorateLinks([link.toObject()], userId);
  return res.status(201).json(decorated);
});

/** PUT /api/links/:id - update title, URL, alias and/or campaign. */
const updateLink = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { title, originalUrl, customAlias, campaignId } = req.body;

  const link = await Link.findOne({ _id: req.params.id, userId });
  if (!link) return res.status(404).json({ message: 'Link not found' });

  if (title !== undefined) {
    if (!title.trim()) return res.status(400).json({ message: 'Title cannot be empty' });
    link.title = title.trim();
  }

  if (originalUrl !== undefined) {
    if (!isValidUrl(originalUrl.trim())) {
      return res.status(400).json({ message: 'A valid destination URL (http/https) is required' });
    }
    link.originalUrl = originalUrl.trim();
  }

  // Campaign can be set, changed, or cleared (null / "none" / "").
  if (campaignId !== undefined) {
    if (!campaignId || campaignId === 'none') {
      link.campaignId = null;
    } else {
      const camp = await Campaign.findOne({ _id: campaignId, userId });
      if (!camp) return res.status(400).json({ message: 'Selected campaign does not exist' });
      link.campaignId = camp._id;
    }
  }

  // Custom alias change - validate + ensure uniqueness against other links.
  if (customAlias !== undefined) {
    const candidate = (customAlias || '').trim();
    if (candidate === '') {
      // Clearing the alias keeps the existing short code (avoids breaking live links).
      link.customAlias = null;
    } else {
      if (!isValidAlias(candidate)) {
        return res.status(400).json({
          message: 'Custom alias must be 3-40 characters: letters, numbers, hyphen or underscore only',
        });
      }
      if (isReservedAlias(candidate)) {
        return res.status(400).json({ message: 'That alias is reserved. Please choose another.' });
      }
      if (candidate !== link.shortCode) {
        const taken = await Link.exists({ shortCode: candidate, _id: { $ne: link._id } });
        if (taken) return res.status(409).json({ message: 'That custom alias is already taken' });
        link.shortCode = candidate;
      }
      link.customAlias = candidate;
    }
  }

  await link.save();
  const [decorated] = await decorateLinks([link.toObject()], userId);
  return res.json(decorated);
});

/** DELETE /api/links/:id - delete a link and its clicks/conversions. */
const deleteLink = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const link = await Link.findOne({ _id: req.params.id, userId });
  if (!link) return res.status(404).json({ message: 'Link not found' });

  await Promise.all([
    Click.deleteMany({ linkId: link._id }),
    Conversion.deleteMany({ linkId: link._id }),
  ]);
  await link.deleteOne();

  return res.json({ message: 'Link deleted' });
});

module.exports = {
  listLinks,
  getLink,
  createLink,
  updateLink,
  deleteLink,
  buildShortUrl,
};
