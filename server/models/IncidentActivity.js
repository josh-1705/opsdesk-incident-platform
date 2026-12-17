const mongoose = require('mongoose');

const incidentActivitySchema = new mongoose.Schema(
  {
    incident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      required: true,
      index: true,
    },
    incidentId: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: [
        'Incident',
        'Assignment',
        'Status',
        'Severity',
        'Comment',
        'Resolution',
        'Archive',
        'System',
      ],
      default: 'Incident',
    },
    action: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    detail: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    changes: {
      field: { type: String, default: '' },
      from: { type: String, default: '' },
      to: { type: String, default: '' },
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

incidentActivitySchema.index({ incident: 1, createdAt: 1 });
incidentActivitySchema.index({ createdAt: -1 });

module.exports = mongoose.model('IncidentActivity', incidentActivitySchema);
