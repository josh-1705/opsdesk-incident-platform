const mongoose = require('mongoose');
const Incident = require('../models/Incident');
const IncidentActivity = require('../models/IncidentActivity');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { getNextIncidentId } = require('../models/Counter');
const { buildSlaDeadlines, computeSlaInfo } = require('../utils/slaUtils');
const {
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  ALLOWED_STATUS_TRANSITIONS,
  OPEN_STATUSES,
  RESOLVED_STATUSES,
} = require('../utils/incidentConstants');

const USER_POPULATE_FIELDS = 'name email role avatar';

function formatUserRef(userDoc) {
  if (!userDoc) return null;
  if (typeof userDoc === 'object' && userDoc._id) {
    return {
      id: userDoc._id,
      name: userDoc.name,
      email: userDoc.email,
      role: userDoc.role,
      avatar: userDoc.avatar || '',
    };
  }
  return { id: userDoc };
}

function formatActivity(act, archivedSet = null) {
  const incidentKey = String(act.incident);
  return {
    id: act._id,
    incidentObjectId: act.incident,
    incidentId: act.incidentId,
    incidentArchived: archivedSet ? archivedSet.has(incidentKey) : false,
    type: act.type,
    action: act.action,
    detail: act.detail || '',
    changes: act.changes || null,
    actor: formatUserRef(act.actor),
    createdAt: act.createdAt,
  };
}

function getIdString(ref) {
  if (!ref) return null;
  return ref._id ? String(ref._id) : String(ref);
}

async function createNotifications(entries) {
  if (!Array.isArray(entries) || entries.length === 0) return;
  const deduped = [];
  const seen = new Set();

  for (const item of entries) {
    if (!item.recipient || String(item.recipient) === String(item.actor)) {
      continue;
    }
    const key = `${item.recipient}:${item.incident}:${item.type}:${item.title}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
  }

  if (deduped.length > 0) {
    await Notification.insertMany(deduped);
  }
}

function formatIncident(inc, timeline) {
  const comments = Array.isArray(inc.comments)
    ? [...inc.comments]
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
        .map((c) => ({
          id: c._id,
          author: formatUserRef(c.author),
          text: c.text,
          createdAt: c.createdAt,
        }))
    : [];

  const result = {
    id: inc._id,
    incidentId: inc.incidentId,
    title: inc.title,
    description: inc.description,
    category: inc.category,
    severity: inc.severity,
    status: inc.status,
    service: inc.service,
    environment: inc.environment,
    rootCause: inc.rootCause || '',
    resolutionSummary: inc.resolutionSummary || '',
    createdBy: formatUserRef(inc.createdBy),
    assignedTo: formatUserRef(inc.assignedTo),
    updatedBy: formatUserRef(inc.updatedBy),
    resolvedAt: inc.resolvedAt,
    closedAt: inc.closedAt,
    firstRespondedAt: inc.firstRespondedAt || null,
    responseDeadline: inc.responseDeadline || null,
    resolutionDeadline: inc.resolutionDeadline || null,
    sla: computeSlaInfo(inc),
    createdAt: inc.createdAt,
    updatedAt: inc.updatedAt,
    commentCount: comments.length,
    comments,
  };

  if (timeline !== undefined) {
    result.timeline = timeline.map((act) => formatActivity(act));
  }

  return result;
}

function buildIncidentLookupQuery(idParam) {
  if (mongoose.Types.ObjectId.isValid(idParam)) {
    return { _id: idParam, isArchived: false };
  }
  return { incidentId: String(idParam).trim().toUpperCase(), isArchived: false };
}

async function populateIncidentQuery(query) {
  return query
    .populate('createdBy', USER_POPULATE_FIELDS)
    .populate('assignedTo', USER_POPULATE_FIELDS)
    .populate('updatedBy', USER_POPULATE_FIELDS)
    .populate('comments.author', USER_POPULATE_FIELDS);
}

function assertCanAccessIncident(incident, user) {
  if (user.role !== 'Reporter') return true;
  const reporterId = incident.createdBy?._id
    ? String(incident.createdBy._id)
    : String(incident.createdBy);
  return reporterId === String(user._id);
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function fetchChronologicalTimeline(incidentObjectId) {
  return IncidentActivity.find({ incident: incidentObjectId })
    .populate('actor', USER_POPULATE_FIELDS)
    .sort({ createdAt: 1, _id: 1 });
}

function getIsoWeekLabel(dateInput) {
  const date = new Date(dateInput);
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((target - yearStart) / 86400000 + 1) / 7);
  return `W${String(weekNo).padStart(2, '0')}`;
}

// GET /api/incidents
const getIncidents = async (req, res) => {
  const {
    search = '',
    status,
    severity,
    category,
    assignee,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = req.query;

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const skip = (page - 1) * limit;

  const filter = { isArchived: false };

  if (req.user.role === 'Reporter') {
    filter.createdBy = req.user._id;
  }

  if (status && status !== 'All') {
    if (!INCIDENT_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status filter value',
      });
    }
    filter.status = status;
  }

  if (severity && severity !== 'All') {
    if (!INCIDENT_SEVERITIES.includes(severity)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid severity filter value',
      });
    }
    filter.severity = severity;
  }

  if (category && category !== 'All') {
    if (!INCIDENT_CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid category filter value',
      });
    }
    filter.category = category;
  }

  if (assignee && assignee !== 'All') {
    if (assignee === 'unassigned') {
      filter.assignedTo = null;
    } else if (mongoose.Types.ObjectId.isValid(assignee)) {
      filter.assignedTo = assignee;
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid assignee filter value',
      });
    }
  }

  const trimmedSearch = String(search).trim();
  if (trimmedSearch) {
    const regex = new RegExp(escapeRegex(trimmedSearch), 'i');
    filter.$or = [{ title: regex }, { incidentId: regex }];
  }

  const allowedSortFields = ['createdAt', 'updatedAt', 'severity', 'status', 'incidentId'];
  const resolvedSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
  const resolvedSortOrder = sortOrder === 'asc' ? 1 : -1;

  const [total, incidents] = await Promise.all([
    Incident.countDocuments(filter),
    populateIncidentQuery(
      Incident.find(filter)
        .sort({ [resolvedSortBy]: resolvedSortOrder, _id: -1 })
        .skip(skip)
        .limit(limit)
    ),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return res.status(200).json({
    success: true,
    incidents: incidents.map((inc) => formatIncident(inc)),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  });
};

// GET /api/incidents/:id
const getIncidentById = async (req, res) => {
  const incident = await populateIncidentQuery(
    Incident.findOne(buildIncidentLookupQuery(req.params.id))
  );

  if (!incident) {
    return res.status(404).json({
      success: false,
      message: 'Incident not found',
    });
  }

  if (!assertCanAccessIncident(incident, req.user)) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: Reporters can only view incidents they reported.',
    });
  }

  const timeline = await fetchChronologicalTimeline(incident._id);

  return res.status(200).json({
    success: true,
    incident: formatIncident(incident, timeline),
  });
};

// POST /api/incidents
const createIncident = async (req, res) => {
  const {
    title,
    description,
    category = 'Application',
    severity = 'Medium',
    service,
    environment = 'Production',
    assignedTo,
  } = req.body;

  let resolvedAssignee = null;

  if (assignedTo) {
    if (req.user.role !== 'Admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only Admins can assign an engineer during creation.',
      });
    }

    if (!mongoose.Types.ObjectId.isValid(assignedTo)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid assigned engineer ID',
      });
    }

    const targetUser = await User.findOne({
      _id: assignedTo,
      isActive: true,
      role: { $in: ['Admin', 'Engineer'] },
    });
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'Assigned engineer not found, inactive, or not an Admin/Engineer',
      });
    }
    resolvedAssignee = targetUser;
  }

  const incidentId = await getNextIncidentId();
  const initialStatus = resolvedAssignee ? 'Assigned' : 'New';
  const now = new Date();
  const { responseDeadline, resolutionDeadline } = buildSlaDeadlines(now, severity);

  const incident = await Incident.create({
    incidentId,
    title: title.trim(),
    description: description.trim(),
    category,
    severity,
    status: initialStatus,
    createdBy: req.user._id,
    assignedTo: resolvedAssignee ? resolvedAssignee._id : null,
    updatedBy: req.user._id,
    service: service.trim(),
    environment,
    firstRespondedAt: resolvedAssignee ? now : null,
    responseDeadline,
    resolutionDeadline,
  });

  const activitiesToInsert = [
    {
      incident: incident._id,
      incidentId: incident.incidentId,
      actor: req.user._id,
      type: 'Incident',
      action: `created ${severity.toLowerCase()} incident`,
      detail: incident.title,
    },
  ];

  if (resolvedAssignee) {
    activitiesToInsert.push({
      incident: incident._id,
      incidentId: incident.incidentId,
      actor: req.user._id,
      type: 'Assignment',
      action: 'assigned engineer',
      detail: `Assigned to ${resolvedAssignee.name}`,
      changes: {
        field: 'assignedTo',
        from: 'Unassigned',
        to: resolvedAssignee.name,
      },
    });
  }

  await IncidentActivity.insertMany(activitiesToInsert);

  if (resolvedAssignee) {
    await createNotifications([
      {
        recipient: resolvedAssignee._id,
        actor: req.user._id,
        incident: incident._id,
        incidentId: incident.incidentId,
        type: 'Assignment',
        title: `Assigned ${incident.incidentId}`,
        message: `${req.user.name} assigned you to "${incident.title}" (${severity}).`,
      },
    ]);
  }

  const populated = await populateIncidentQuery(Incident.findById(incident._id));
  const timeline = await fetchChronologicalTimeline(incident._id);

  return res.status(201).json({
    success: true,
    message: `Incident ${incident.incidentId} created successfully`,
    incident: formatIncident(populated, timeline),
  });
};

// PATCH /api/incidents/:id
const updateIncident = async (req, res) => {
  if (req.user.role === 'Reporter') {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: Reporters do not have permission to modify incidents.',
    });
  }

  const incident = await populateIncidentQuery(
    Incident.findOne(buildIncidentLookupQuery(req.params.id))
  );

  if (!incident) {
    return res.status(404).json({
      success: false,
      message: 'Incident not found',
    });
  }

  const {
    title,
    description,
    category,
    severity,
    status,
    assignedTo,
    service,
    environment,
    rootCause,
    resolutionSummary,
  } = req.body;

  if (assignedTo !== undefined && req.user.role !== 'Admin') {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: Only Admins can assign or reassign engineers.',
    });
  }

  const activities = [];
  const notificationsToSend = [];
  const previousStatus = incident.status;
  const previousSeverity = incident.severity;
  const previousAssigneeId = incident.assignedTo ? String(incident.assignedTo._id) : null;
  const previousAssigneeName = incident.assignedTo ? incident.assignedTo.name : 'Unassigned';
  const reporterId = getIdString(incident.createdBy);

  let nextAssigneeUser = null;
  let assigneeChanged = false;

  if (assignedTo !== undefined) {
    if (assignedTo === null || assignedTo === '') {
      if (previousAssigneeId !== null) {
        assigneeChanged = true;
        incident.assignedTo = null;
      }
    } else {
      if (!mongoose.Types.ObjectId.isValid(assignedTo)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid assigned engineer ID',
        });
      }
      nextAssigneeUser = await User.findOne({
        _id: assignedTo,
        isActive: true,
        role: { $in: ['Admin', 'Engineer'] },
      });
      if (!nextAssigneeUser) {
        return res.status(404).json({
          success: false,
          message: 'Assigned engineer not found, inactive, or not an Admin/Engineer',
        });
      }
      if (previousAssigneeId !== String(nextAssigneeUser._id)) {
        assigneeChanged = true;
        incident.assignedTo = nextAssigneeUser._id;
      }
    }
  }

  // Determine target status (including automatic New -> Assigned on Admin assignment)
  let nextStatus = status;
  if (nextStatus === undefined && assigneeChanged && nextAssigneeUser && previousStatus === 'New') {
    nextStatus = 'Assigned';
  }

  if (nextStatus !== undefined && nextStatus !== previousStatus) {
    const allowedNext = ALLOWED_STATUS_TRANSITIONS[previousStatus] || [];
    if (!allowedNext.includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from ${previousStatus} to ${nextStatus}`,
      });
    }

    incident.status = nextStatus;
    if (!incident.firstRespondedAt && nextStatus !== 'New') {
      incident.firstRespondedAt = new Date();
    }

    if (nextStatus === 'Resolved') {
      incident.resolvedAt = incident.resolvedAt || new Date();
    } else if (nextStatus === 'Closed') {
      incident.closedAt = new Date();
      incident.resolvedAt = incident.resolvedAt || new Date();
    } else if (
      (previousStatus === 'Resolved' || previousStatus === 'Closed') &&
      nextStatus === 'Investigating'
    ) {
      incident.resolvedAt = null;
      incident.closedAt = null;
    }

    const isResolutionEvent = nextStatus === 'Resolved' || nextStatus === 'Closed';
    activities.push({
      incident: incident._id,
      incidentId: incident.incidentId,
      actor: req.user._id,
      type: isResolutionEvent ? 'Resolution' : 'Status',
      action: `changed status from ${previousStatus} to ${nextStatus}`,
      detail: `Status updated by ${req.user.name}`,
      changes: {
        field: 'status',
        from: previousStatus,
        to: nextStatus,
      },
    });

    const currentAssigneeId = getIdString(incident.assignedTo);
    const statusRecipients = [reporterId, currentAssigneeId].filter(Boolean);
    for (const recipientId of statusRecipients) {
      notificationsToSend.push({
        recipient: recipientId,
        actor: req.user._id,
        incident: incident._id,
        incidentId: incident.incidentId,
        type: isResolutionEvent ? 'Resolution' : 'Status',
        title: isResolutionEvent
          ? `${incident.incidentId} marked ${nextStatus}`
          : `${incident.incidentId} status updated`,
        message: `${req.user.name} moved "${incident.title}" from ${previousStatus} to ${nextStatus}.`,
      });
    }
  }

  if (assigneeChanged) {
    const nextAssigneeName = nextAssigneeUser ? nextAssigneeUser.name : 'Unassigned';
    if (nextAssigneeUser && !incident.firstRespondedAt) {
      incident.firstRespondedAt = new Date();
    }
    activities.push({
      incident: incident._id,
      incidentId: incident.incidentId,
      actor: req.user._id,
      type: 'Assignment',
      action: nextAssigneeUser ? `assigned to ${nextAssigneeName}` : 'unassigned incident',
      detail: `${previousAssigneeName} -> ${nextAssigneeName}`,
      changes: {
        field: 'assignedTo',
        from: previousAssigneeName,
        to: nextAssigneeName,
      },
    });

    if (nextAssigneeUser) {
      notificationsToSend.push({
        recipient: nextAssigneeUser._id,
        actor: req.user._id,
        incident: incident._id,
        incidentId: incident.incidentId,
        type: 'Assignment',
        title: `Assigned ${incident.incidentId}`,
        message: `${req.user.name} assigned you to "${incident.title}" (${severity || incident.severity}).`,
      });
    }
  }

  if (severity !== undefined && severity !== previousSeverity) {
    incident.severity = severity;
    const updatedDeadlines = buildSlaDeadlines(incident.createdAt, severity);
    incident.responseDeadline = updatedDeadlines.responseDeadline;
    incident.resolutionDeadline = updatedDeadlines.resolutionDeadline;

    activities.push({
      incident: incident._id,
      incidentId: incident.incidentId,
      actor: req.user._id,
      type: 'Severity',
      action: `changed severity from ${previousSeverity} to ${severity}`,
      detail: `Severity updated by ${req.user.name}`,
      changes: {
        field: 'severity',
        from: previousSeverity,
        to: severity,
      },
    });
  }

  if (title !== undefined) incident.title = title.trim();
  if (description !== undefined) incident.description = description.trim();
  if (category !== undefined) incident.category = category;
  if (service !== undefined) incident.service = service.trim();
  if (environment !== undefined) incident.environment = environment;

  if (rootCause !== undefined && rootCause.trim() !== (incident.rootCause || '')) {
    incident.rootCause = rootCause.trim();
    activities.push({
      incident: incident._id,
      incidentId: incident.incidentId,
      actor: req.user._id,
      type: 'Incident',
      action: 'updated root cause analysis',
      detail: incident.rootCause.slice(0, 140),
    });
  }

  if (
    resolutionSummary !== undefined &&
    resolutionSummary.trim() !== (incident.resolutionSummary || '')
  ) {
    incident.resolutionSummary = resolutionSummary.trim();
    activities.push({
      incident: incident._id,
      incidentId: incident.incidentId,
      actor: req.user._id,
      type: 'Resolution',
      action: 'updated resolution summary',
      detail: incident.resolutionSummary.slice(0, 140),
    });
  }

  incident.updatedBy = req.user._id;
  await incident.save();

  if (activities.length > 0) {
    await IncidentActivity.insertMany(activities);
  }
  await createNotifications(notificationsToSend);

  const populated = await populateIncidentQuery(Incident.findById(incident._id));
  const timeline = await fetchChronologicalTimeline(incident._id);

  return res.status(200).json({
    success: true,
    message: `Incident ${incident.incidentId} updated successfully`,
    incident: formatIncident(populated, timeline),
  });
};

// DELETE /api/incidents/:id (Admin only - safe archival)
const deleteIncident = async (req, res) => {
  const incident = await Incident.findOne(buildIncidentLookupQuery(req.params.id));

  if (!incident) {
    return res.status(404).json({
      success: false,
      message: 'Incident not found',
    });
  }

  incident.isArchived = true;
  incident.archivedAt = new Date();
  incident.archivedBy = req.user._id;
  incident.updatedBy = req.user._id;
  await incident.save();

  await IncidentActivity.create({
    incident: incident._id,
    incidentId: incident.incidentId,
    actor: req.user._id,
    type: 'Archive',
    action: 'archived incident',
    detail: `Archived by ${req.user.name}`,
  });

  return res.status(200).json({
    success: true,
    message: `Incident ${incident.incidentId} archived successfully`,
  });
};

// POST /api/incidents/:id/comments
const addComment = async (req, res) => {
  const incident = await populateIncidentQuery(
    Incident.findOne(buildIncidentLookupQuery(req.params.id))
  );

  if (!incident) {
    return res.status(404).json({
      success: false,
      message: 'Incident not found',
    });
  }

  if (!assertCanAccessIncident(incident, req.user)) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: Reporters can only comment on incidents they reported.',
    });
  }

  const text = req.body.text.trim();
  const createdAt = new Date();

  incident.comments.push({
    author: req.user._id,
    text,
    createdAt,
  });
  incident.updatedBy = req.user._id;
  await incident.save();

  await IncidentActivity.create({
    incident: incident._id,
    incidentId: incident.incidentId,
    actor: req.user._id,
    type: 'Comment',
    action: 'added an investigation comment',
    detail: text.slice(0, 200),
  });

  const commentRecipients = [
    getIdString(incident.createdBy),
    getIdString(incident.assignedTo),
  ].filter(Boolean);

  await createNotifications(
    commentRecipients.map((recipientId) => ({
      recipient: recipientId,
      actor: req.user._id,
      incident: incident._id,
      incidentId: incident.incidentId,
      type: 'Comment',
      title: `New comment on ${incident.incidentId}`,
      message: `${req.user.name}: "${text.slice(0, 120)}"`,
    }))
  );

  const populated = await populateIncidentQuery(Incident.findById(incident._id));
  const timeline = await fetchChronologicalTimeline(incident._id);

  return res.status(201).json({
    success: true,
    message: 'Comment added successfully',
    incident: formatIncident(populated, timeline),
  });
};

// GET /api/incidents/stats
const getIncidentStats = async (req, res) => {
  const scopeFilter = req.user.role === 'Reporter' ? { createdBy: req.user._id } : {};

  const allScopedIncidents = await Incident.find(scopeFilter)
    .select(
      'incidentId severity status service isArchived createdAt updatedAt resolvedAt closedAt firstRespondedAt responseDeadline resolutionDeadline'
    )
    .lean();

  const incidents = allScopedIncidents.filter((inc) => !inc.isArchived);
  const archivedIdSet = new Set(
    allScopedIncidents.filter((inc) => inc.isArchived).map((inc) => String(inc._id))
  );

  const severityCounts = {
    Critical: 0,
    High: 0,
    Medium: 0,
    Low: 0,
  };

  const statusCounts = {
    New: 0,
    Assigned: 0,
    Investigating: 0,
    Resolved: 0,
    Closed: 0,
  };

  const slaSummary = {
    onTrack: 0,
    atRisk: 0,
    breached: 0,
    compliancePercent: 100,
  };

  let openCount = 0;
  let criticalActiveCount = 0;
  let criticalAllCount = 0;
  let resolvedCount = 0;
  let closedCount = 0;
  let totalMttrMins = 0;
  let mttrSamples = 0;

  const serviceMap = new Map();
  const weeklyMap = new Map();

  // Build 14-day window buckets keyed by YYYY-MM-DD (UTC)
  const today = new Date();
  const dayBuckets = [];
  const dayMap = new Map();
  for (let offset = 13; offset >= 0; offset -= 1) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - offset));
    const isoDate = d.toISOString().slice(0, 10);
    const label = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      timeZone: 'UTC',
    }).format(d);
    const bucket = { date: label, isoDate, created: 0, resolved: 0 };
    dayBuckets.push(bucket);
    dayMap.set(isoDate, bucket);
  }

  for (const inc of incidents) {
    if (severityCounts[inc.severity] !== undefined) {
      severityCounts[inc.severity] += 1;
    }
    if (statusCounts[inc.status] !== undefined) {
      statusCounts[inc.status] += 1;
    }

    const slaInfo = computeSlaInfo(inc, today);
    if (slaInfo.status === 'Breached') {
      slaSummary.breached += 1;
    } else if (slaInfo.status === 'At Risk') {
      slaSummary.atRisk += 1;
    } else {
      slaSummary.onTrack += 1;
    }

    if (OPEN_STATUSES.includes(inc.status)) {
      openCount += 1;
    }
    if (RESOLVED_STATUSES.includes(inc.status)) {
      resolvedCount += 1;
    }
    if (inc.status === 'Closed') {
      closedCount += 1;
    }
    if (inc.severity === 'Critical') {
      criticalAllCount += 1;
      if (!RESOLVED_STATUSES.includes(inc.status)) {
        criticalActiveCount += 1;
      }
    }

    const createdKey = inc.createdAt ? new Date(inc.createdAt).toISOString().slice(0, 10) : null;
    if (createdKey && dayMap.has(createdKey)) {
      dayMap.get(createdKey).created += 1;
    }

    let durationMins = null;
    if (inc.resolvedAt && inc.createdAt) {
      const resolvedDate = new Date(inc.resolvedAt);
      const createdDate = new Date(inc.createdAt);
      durationMins = Math.max(1, Math.round((resolvedDate - createdDate) / 60000));
      totalMttrMins += durationMins;
      mttrSamples += 1;

      const resolvedKey = resolvedDate.toISOString().slice(0, 10);
      if (dayMap.has(resolvedKey)) {
        dayMap.get(resolvedKey).resolved += 1;
      }

      const weekLabel = getIsoWeekLabel(resolvedDate);
      const weekEntry = weeklyMap.get(weekLabel) || { week: weekLabel, totalMins: 0, count: 0 };
      weekEntry.totalMins += durationMins;
      weekEntry.count += 1;
      weeklyMap.set(weekLabel, weekEntry);
    }

    const svcName = inc.service || 'Unspecified';
    const svcEntry = serviceMap.get(svcName) || {
      service: svcName,
      incidents: 0,
      totalMttr: 0,
      resolvedSamples: 0,
    };
    svcEntry.incidents += 1;
    if (durationMins !== null) {
      svcEntry.totalMttr += durationMins;
      svcEntry.resolvedSamples += 1;
    }
    serviceMap.set(svcName, svcEntry);
  }

  if (incidents.length > 0) {
    slaSummary.compliancePercent = Math.round(
      ((incidents.length - slaSummary.breached) / incidents.length) * 100
    );
  }

  const avgMttrMins = mttrSamples > 0 ? Math.round(totalMttrMins / mttrSamples) : 0;

  const serviceVolume = Array.from(serviceMap.values())
    .sort((a, b) => b.incidents - a.incidents)
    .slice(0, 8)
    .map((entry) => ({
      service: entry.service,
      incidents: entry.incidents,
      mttr: entry.resolvedSamples > 0 ? Math.round(entry.totalMttr / entry.resolvedSamples) : 0,
    }));

  const weeklyMttr = Array.from(weeklyMap.values()).map((entry) => ({
    week: entry.week,
    mttrMins: Math.round(entry.totalMins / entry.count),
  }));

  // Preserve full audit history even for archived incidents
  const auditIncidentIds = allScopedIncidents.map((inc) => inc._id);
  const recentActivityDocs =
    auditIncidentIds.length > 0
      ? await IncidentActivity.find({
          incident: { $in: auditIncidentIds },
        })
          .populate('actor', USER_POPULATE_FIELDS)
          .sort({ createdAt: -1, _id: -1 })
          .limit(50)
      : [];

  return res.status(200).json({
    success: true,
    stats: {
      total: incidents.length,
      open: openCount,
      critical: criticalActiveCount,
      criticalAll: criticalAllCount,
      resolved: resolvedCount,
      closed: closedCount,
      avgMttrMins,
    },
    slaSummary,
    severityDistribution: INCIDENT_SEVERITIES.map((name) => ({
      name,
      count: severityCounts[name] || 0,
    })),
    statusDistribution: INCIDENT_STATUSES.map((name) => ({
      name,
      count: statusCounts[name] || 0,
    })),
    trend: dayBuckets,
    serviceVolume,
    weeklyMttr,
    recentActivity: recentActivityDocs.map((act) => formatActivity(act, archivedIdSet)),
  });
};

module.exports = {
  getIncidents,
  getIncidentById,
  createIncident,
  updateIncident,
  deleteIncident,
  addComment,
  getIncidentStats,
};
