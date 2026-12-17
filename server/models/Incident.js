const mongoose = require('mongoose');
const {
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  INCIDENT_ENVIRONMENTS,
} = require('../utils/incidentConstants');

const commentSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Comment author is required'],
    },
    text: {
      type: String,
      required: [true, 'Comment text is required'],
      trim: true,
      minlength: [1, 'Comment cannot be empty'],
      maxlength: [2000, 'Comment cannot exceed 2000 characters'],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const incidentSchema = new mongoose.Schema(
  {
    incidentId: {
      type: String,
      required: [true, 'Incident identifier is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: [5, 'Title must contain at least 5 characters'],
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      minlength: [10, 'Description must contain at least 10 characters'],
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: INCIDENT_CATEGORIES,
        message: 'Invalid incident category',
      },
      default: 'Application',
    },
    severity: {
      type: String,
      required: [true, 'Severity is required'],
      enum: {
        values: INCIDENT_SEVERITIES,
        message: 'Invalid severity level',
      },
      default: 'Medium',
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: {
        values: INCIDENT_STATUSES,
        message: 'Invalid incident status',
      },
      default: 'New',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reporter is required'],
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    service: {
      type: String,
      required: [true, 'Affected service is required'],
      trim: true,
      maxlength: [80, 'Service name cannot exceed 80 characters'],
    },
    environment: {
      type: String,
      enum: {
        values: INCIDENT_ENVIRONMENTS,
        message: 'Invalid environment',
      },
      default: 'Production',
    },
    rootCause: {
      type: String,
      trim: true,
      maxlength: [2000, 'Root cause cannot exceed 2000 characters'],
      default: '',
    },
    resolutionSummary: {
      type: String,
      trim: true,
      maxlength: [2000, 'Resolution summary cannot exceed 2000 characters'],
      default: '',
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    closedAt: {
      type: Date,
      default: null,
    },
    firstRespondedAt: {
      type: Date,
      default: null,
    },
    responseDeadline: {
      type: Date,
      default: null,
    },
    resolutionDeadline: {
      type: Date,
      default: null,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
    archivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    comments: {
      type: [commentSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

incidentSchema.index({ isArchived: 1, status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ isArchived: 1, createdBy: 1, createdAt: -1 });
incidentSchema.index({ isArchived: 1, assignedTo: 1, status: 1 });
incidentSchema.index({ isArchived: 1, category: 1, severity: 1 });
incidentSchema.index({ title: 'text', incidentId: 'text' });

module.exports = mongoose.model('Incident', incidentSchema);
