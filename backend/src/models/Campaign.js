const mongoose = require('mongoose');

const campaignSchema = new mongoose.Schema(
  {
    // Owner of the campaign - enforces per-user data isolation.
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Campaign name is required'],
      trim: true,
      maxlength: [120, 'Campaign name is too long'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Description is too long'],
    },
  },
  { timestamps: true }
);

// A user cannot have two campaigns with the exact same name.
campaignSchema.index({ userId: 1, name: 1 }, { unique: true });

campaignSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Campaign', campaignSchema);
