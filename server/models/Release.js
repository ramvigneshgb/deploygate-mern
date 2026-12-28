const mongoose = require('mongoose');

const checklistItemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Checklist item title is required'],
      trim: true,
    },
    category: {
      type: String,
      enum: [
        'Pre-Deploy',
        'Database',
        'Post-Deploy Verification',
        'Rollback Plan',
      ],
      default: 'Pre-Deploy',
    },
    completed: {
      type: Boolean,
      default: false,
    },
    isCritical: {
      type: Boolean,
      default: false,
    },
    checked: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: true },
);

const releaseSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Release name is required'],
      trim: true,
    },
    version: {
      type: String,
      required: [true, 'Release version is required'],
      trim: true,
    },
    environment: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: [
        'planned',
        'in_progress',
        'ready',
        'blocked',
        'deployed',
        'rolled_back',
      ],
      default: 'planned',
    },
    rollbackReason: {
      type: String,
      trim: true,
    },
    checklist: {
      type: [checklistItemSchema],
      default: [],
    },
  },
  { timestamps: true },
);

module.exports =
  mongoose.models.Release || mongoose.model('Release', releaseSchema);
