const Campaign = require('../models/Campaign');
const Link = require('../models/Link');
const Click = require('../models/Click');
const Conversion = require('../models/Conversion');
const asyncHandler = require('../utils/asyncHandler');

/**
 * GET /api/campaigns
 * List the current user's campaigns, each annotated with link/click/conversion
 * totals so the campaigns screen can render summary cards without extra calls.
 */
const listCampaigns = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const campaigns = await Campaign.find({ userId }).sort({ createdAt: -1 }).lean();

  // Aggregate link counts per campaign.
  const links = await Link.find({ userId }).select('_id campaignId').lean();
  const linksByCampaign = new Map();
  links.forEach((l) => {
    const key = l.campaignId ? String(l.campaignId) : null;
    if (!linksByCampaign.has(key)) linksByCampaign.set(key, []);
    linksByCampaign.get(key).push(l._id);
  });

  // Clicks and conversions grouped by campaign via the link -> campaign map.
  const linkToCampaign = new Map(links.map((l) => [String(l._id), l.campaignId ? String(l.campaignId) : null]));

  const [clickAgg, convAgg] = await Promise.all([
    Click.aggregate([
      { $match: { userId } },
      { $group: { _id: '$linkId', count: { $sum: 1 } } },
    ]),
    Conversion.aggregate([
      { $match: { userId } },
      { $group: { _id: '$linkId', count: { $sum: 1 } } },
    ]),
  ]);

  const clicksByCampaign = {};
  const convByCampaign = {};
  clickAgg.forEach((c) => {
    const camp = linkToCampaign.get(String(c._id));
    if (camp) clicksByCampaign[camp] = (clicksByCampaign[camp] || 0) + c.count;
  });
  convAgg.forEach((c) => {
    const camp = linkToCampaign.get(String(c._id));
    if (camp) convByCampaign[camp] = (convByCampaign[camp] || 0) + c.count;
  });

  const result = campaigns.map((c) => {
    const key = String(c._id);
    const clicks = clicksByCampaign[key] || 0;
    const conversions = convByCampaign[key] || 0;
    return {
      ...c,
      linkCount: (linksByCampaign.get(key) || []).length,
      clicks,
      conversions,
      conversionRate: clicks > 0 ? Number(((conversions / clicks) * 100).toFixed(1)) : 0,
    };
  });

  return res.json(result);
});

/** POST /api/campaigns - create a campaign. */
const createCampaign = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ message: 'Campaign name is required' });
  }

  const campaign = await Campaign.create({
    userId: req.user._id,
    name: name.trim(),
    description: (description || '').trim(),
  });

  return res.status(201).json(campaign);
});

/** GET /api/campaigns/:id - single campaign (owner only). */
const getCampaign = asyncHandler(async (req, res) => {
  const campaign = await Campaign.findOne({ _id: req.params.id, userId: req.user._id });
  if (!campaign) return res.status(404).json({ message: 'Campaign not found' });
  return res.json(campaign);
});

/** PUT /api/campaigns/:id - update name/description. */
const updateCampaign = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  const campaign = await Campaign.findOne({ _id: req.params.id, userId: req.user._id });
  if (!campaign) return res.status(404).json({ message: 'Campaign not found' });

  if (name !== undefined) campaign.name = name.trim();
  if (description !== undefined) campaign.description = description.trim();
  await campaign.save();

  return res.json(campaign);
});

/**
 * DELETE /api/campaigns/:id
 * Deleting a campaign unassigns its links (campaignId -> null); links remain.
 */
const deleteCampaign = asyncHandler(async (req, res) => {
  const campaign = await Campaign.findOne({ _id: req.params.id, userId: req.user._id });
  if (!campaign) return res.status(404).json({ message: 'Campaign not found' });

  await Link.updateMany(
    { userId: req.user._id, campaignId: campaign._id },
    { $set: { campaignId: null } }
  );
  await campaign.deleteOne();

  return res.json({ message: 'Campaign deleted and its links unassigned' });
});

module.exports = {
  listCampaigns,
  createCampaign,
  getCampaign,
  updateCampaign,
  deleteCampaign,
};
