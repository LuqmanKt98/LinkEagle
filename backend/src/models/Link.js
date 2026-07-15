const mongoose = require('mongoose');

const linkSchema = new mongoose.Schema(
  {
    // Owner of the link - enforces per-user data isolation.
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [160, 'Title is too long'],
    },
    originalUrl: {
      type: String,
      required: [true, 'Destination URL is required'],
      trim: true,
    },
    // Unique, system-generated code used in the redirect path (GET /:code).
    // When a custom alias is provided, shortCode === customAlias.
    shortCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    // Optional user-chosen alias. Stored separately so we can tell whether the
    // code was auto-generated or chosen by the user.
    customAlias: {
      type: String,
      trim: true,
      default: null,
    },
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campaign',
      default: null,
      index: true,
    },
  },
  { timestamps: true }
);

linkSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Link', linkSchema);
