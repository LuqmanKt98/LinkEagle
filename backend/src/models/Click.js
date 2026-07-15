const mongoose = require('mongoose');

/**
 * A single visit to a short link. One document is written per redirect.
 * Missing enrichment values are stored as "Unknown" (never left blank) so
 * analytics buckets are always well defined.
 */
const clickSchema = new mongoose.Schema(
  {
    linkId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Link',
      required: true,
      index: true,
    },
    // Denormalised owner id so per-user analytics can aggregate without a join.
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
    deviceType: { type: String, default: 'Unknown' }, // mobile | desktop | tablet | Unknown
    browser: { type: String, default: 'Unknown' },
    os: { type: String, default: 'Unknown' },
    country: { type: String, default: 'Unknown' },
    city: { type: String, default: 'Unknown' },
    referrer: { type: String, default: 'direct' },
  },
  { versionKey: false }
);

clickSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Click', clickSchema);
