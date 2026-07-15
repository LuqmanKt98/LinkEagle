/**
 * LinkEagle seed script.
 *
 * Reads ../../data/sample_data.json, then:
 *   1. Resets the demo account (and only the demo account) and its data.
 *   2. Creates the demo user, campaigns and links.
 *   3. Synthesizes click + conversion history from each link's seed counts so
 *      the dashboard and analytics are populated on first run.
 *
 * Registered accounts created through the app are left untouched.
 *
 * Run with:  npm run seed   (from the backend/ folder)
 */
require('dotenv').config();
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');

const connectDB = require('../src/config/db');
const User = require('../src/models/User');
const Campaign = require('../src/models/Campaign');
const Link = require('../src/models/Link');
const Click = require('../src/models/Click');
const Conversion = require('../src/models/Conversion');

const DAY_MS = 24 * 60 * 60 * 1000;
const DATA_FILE = path.resolve(__dirname, '../../data/sample_data.json');

// ---------------------------------------------------------------------------
// Small random helpers
// ---------------------------------------------------------------------------

/** Pick a key from a { key: weight } map according to its weights. */
function weightedPick(mix) {
  const entries = Object.entries(mix);
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let r = Math.random() * total;
  for (const [key, w] of entries) {
    r -= w;
    if (r <= 0) return key;
  }
  return entries[entries.length - 1][0];
}

/** Pick a uniformly random element of an array. */
function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// "Other" countries expand into a small realistic pool of ISO codes.
const OTHER_COUNTRIES = ['FR', 'CA', 'AU', 'BR', 'JP', 'NL', 'ES'];

// Representative city per country (purely cosmetic for the demo data).
const CITY_BY_COUNTRY = {
  US: 'New York',
  IN: 'Mumbai',
  GB: 'London',
  DE: 'Berlin',
  FR: 'Paris',
  CA: 'Toronto',
  AU: 'Sydney',
  BR: 'Sao Paulo',
  JP: 'Tokyo',
  NL: 'Amsterdam',
  ES: 'Madrid',
};

// Referrer mix keys -> stored hostnames.
const REFERRER_MAP = {
  'youtube.com': 'youtube.com',
  'instagram.com': 'instagram.com',
  direct: 'direct',
  blog: 'blog.mysite.com',
};

// Browser / OS pools by device type (clickModel has no browser mix, so we
// synthesize plausible values).
const BROWSERS_BY_DEVICE = {
  mobile: ['Chrome', 'Safari', 'Samsung Internet', 'Chrome', 'Safari'],
  desktop: ['Chrome', 'Firefox', 'Edge', 'Chrome', 'Safari'],
  tablet: ['Safari', 'Chrome', 'Safari'],
};
const OS_BY_DEVICE = {
  mobile: ['Android', 'iOS', 'Android'],
  desktop: ['Windows', 'macOS', 'Windows', 'Linux'],
  tablet: ['iPadOS', 'Android'],
};

/**
 * Choose a timestamp within the last `spreadDays` days, biased toward more
 * recent days so "clicks over time" trends gently upward (like the wireframe).
 *
 * We assign the click to a whole day (0 = today) using a gentle recency bias,
 * then place it at a random moment inside that day's window. Today's window is
 * clamped to "now" so no timestamps land in the future - and, because the bias
 * gives recent days a little more volume, the current (partial) day still shows
 * a healthy value instead of a jarring drop to near-zero.
 */
function randomTimestamp(spreadDays, now) {
  const dayOffset = Math.floor(spreadDays * Math.pow(Math.random(), 1.18)); // 0 = today
  const dayStart = new Date(now);
  dayStart.setUTCHours(0, 0, 0, 0);
  dayStart.setUTCDate(dayStart.getUTCDate() - dayOffset);

  const startMs = dayStart.getTime();
  const endMs = Math.min(startMs + DAY_MS, now); // clamp today to the current moment
  const ts = startMs + Math.random() * Math.max(endMs - startMs, 1);
  return new Date(ts);
}

// ---------------------------------------------------------------------------
// Seed routine
// ---------------------------------------------------------------------------

async function seed() {
  if (!fs.existsSync(DATA_FILE)) {
    console.error(`[seed] Could not find sample data at ${DATA_FILE}`);
    process.exit(1);
  }

  const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
  const { demoUser, campaigns, links, clickModel } = data;

  await connectDB();
  console.log('[seed] Connected. Resetting demo account...');

  // --- 1. Reset ONLY the demo account and its data -------------------------
  const existing = await User.findOne({ email: demoUser.email.toLowerCase() });
  if (existing) {
    const oldLinks = await Link.find({ userId: existing._id }).select('_id');
    const oldLinkIds = oldLinks.map((l) => l._id);
    await Promise.all([
      Click.deleteMany({ userId: existing._id }),
      Conversion.deleteMany({ userId: existing._id }),
      Click.deleteMany({ linkId: { $in: oldLinkIds } }),
      Conversion.deleteMany({ linkId: { $in: oldLinkIds } }),
    ]);
    await Link.deleteMany({ userId: existing._id });
    await Campaign.deleteMany({ userId: existing._id });
    await User.deleteOne({ _id: existing._id });
    console.log('[seed] Existing demo data removed.');
  }

  // --- 2. Create the demo user --------------------------------------------
  const user = await User.create({
    name: demoUser.name,
    email: demoUser.email,
    password: demoUser.password, // hashed by the User model pre-save hook
  });
  console.log(`[seed] Created demo user: ${user.email}`);

  // --- 3. Create campaigns -------------------------------------------------
  const campaignByName = {};
  for (const c of campaigns) {
    // eslint-disable-next-line no-await-in-loop
    const created = await Campaign.create({
      userId: user._id,
      name: c.name,
      description: c.description || '',
    });
    campaignByName[c.name] = created._id;
  }
  console.log(`[seed] Created ${campaigns.length} campaigns.`);

  // --- 4. Create links -----------------------------------------------------
  const createdLinks = [];
  for (const l of links) {
    // eslint-disable-next-line no-await-in-loop
    const created = await Link.create({
      userId: user._id,
      title: l.title,
      originalUrl: l.originalUrl,
      shortCode: l.shortCode,
      customAlias: l.shortCode, // seeded codes double as custom aliases
      campaignId: l.campaign ? campaignByName[l.campaign] || null : null,
    });
    createdLinks.push({ doc: created, seed: l });
  }
  console.log(`[seed] Created ${createdLinks.length} links.`);

  // --- 5. Synthesize clicks + conversions per link -------------------------
  const spreadDays = (clickModel && clickModel.spreadDays) || 30;
  const deviceMix = (clickModel && clickModel.deviceMix) || { mobile: 0.58, desktop: 0.3, tablet: 0.12 };
  const countryMix = (clickModel && clickModel.countryMix) || { US: 0.41, IN: 0.25, GB: 0.18, DE: 0.12, Other: 0.04 };
  const referrerMix = (clickModel && clickModel.referrerMix) || { 'youtube.com': 0.34, 'instagram.com': 0.24, direct: 0.22, blog: 0.2 };
  const now = Date.now();

  let totalClicks = 0;
  let totalConversions = 0;

  for (const { doc, seed: linkSeed } of createdLinks) {
    const numClicks = linkSeed.seedClicks || 0;
    const numConversions = Math.min(linkSeed.seedConversions || 0, numClicks);

    // Build click documents.
    const clickDocs = [];
    for (let i = 0; i < numClicks; i += 1) {
      const deviceType = weightedPick(deviceMix);

      let country = weightedPick(countryMix);
      if (country === 'Other') country = pick(OTHER_COUNTRIES);
      const city = CITY_BY_COUNTRY[country] || 'Unknown';

      const referrerKey = weightedPick(referrerMix);
      const referrer = REFERRER_MAP[referrerKey] || referrerKey;

      clickDocs.push({
        linkId: doc._id,
        userId: user._id,
        timestamp: randomTimestamp(spreadDays, now),
        deviceType,
        browser: pick(BROWSERS_BY_DEVICE[deviceType] || ['Chrome']),
        os: pick(OS_BY_DEVICE[deviceType] || ['Windows']),
        country,
        city,
        referrer,
      });
    }

    // Insert clicks in batches to keep memory bounded.
    const insertedClicks = [];
    const BATCH = 2000;
    for (let i = 0; i < clickDocs.length; i += BATCH) {
      // eslint-disable-next-line no-await-in-loop
      const batch = await Click.insertMany(clickDocs.slice(i, i + BATCH), { ordered: false });
      insertedClicks.push(...batch);
    }
    totalClicks += insertedClicks.length;

    // Build conversions, each attributed to a random click of this link.
    const conversionDocs = [];
    for (let i = 0; i < numConversions; i += 1) {
      const sourceClick = insertedClicks.length
        ? insertedClicks[Math.floor(Math.random() * insertedClicks.length)]
        : null;
      const baseTime = sourceClick ? new Date(sourceClick.timestamp).getTime() : now;
      conversionDocs.push({
        linkId: doc._id,
        userId: user._id,
        clickId: sourceClick ? sourceClick._id : null,
        value: Number((10 + Math.random() * 190).toFixed(2)), // $10 - $200
        timestamp: new Date(baseTime + Math.random() * 6 * 60 * 60 * 1000), // within 6h
      });
    }
    if (conversionDocs.length) {
      // eslint-disable-next-line no-await-in-loop
      await Conversion.insertMany(conversionDocs, { ordered: false });
    }
    totalConversions += conversionDocs.length;

    console.log(`[seed]   ${doc.shortCode}: ${insertedClicks.length} clicks, ${conversionDocs.length} conversions`);
  }

  console.log('[seed] ------------------------------------------------------');
  console.log(`[seed] Done. ${totalClicks} clicks and ${totalConversions} conversions synthesized.`);
  console.log(`[seed] Demo login -> email: ${demoUser.email}  password: ${demoUser.password}`);
  console.log('[seed] ------------------------------------------------------');

  await mongoose.connection.close();
  process.exit(0);
}

seed().catch(async (err) => {
  console.error('[seed] Failed:', err);
  try {
    await mongoose.connection.close();
  } catch (_e) {
    /* ignore */
  }
  process.exit(1);
});
