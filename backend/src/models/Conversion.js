const mongoose = require('mongoose');

/**
 * A conversion (e.g. a sale) attributed to a link, optionally tied to the
 * originating click and carrying an optional monetary value.
 */
const conversionSchema = new mongoose.Schema(
  {
    linkId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Link',
      required: true,
      index: true,
    },
    // Denormalised owner id for efficient per-user analytics aggregation.
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    clickId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Click',
      default: null,
    },
    value: {
      type: Number,
      default: 0,
      min: 0,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { versionKey: false }
);

conversionSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Conversion', conversionSchema);
