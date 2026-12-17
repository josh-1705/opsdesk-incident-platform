const INCIDENT_CATEGORIES = [
  'Infrastructure',
  'Application',
  'Database',
  'Security',
  'Network',
  'Performance',
  'Other',
];

const INCIDENT_SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];

const INCIDENT_STATUSES = [
  'New',
  'Assigned',
  'Investigating',
  'Resolved',
  'Closed',
];

const INCIDENT_ENVIRONMENTS = ['Production', 'Staging', 'Development'];

const ALLOWED_STATUS_TRANSITIONS = {
  New: ['Assigned', 'Investigating'],
  Assigned: ['Investigating', 'Resolved'],
  Investigating: ['Resolved', 'Assigned'],
  Resolved: ['Closed', 'Investigating'],
  Closed: ['Investigating'],
};

const OPEN_STATUSES = ['New', 'Assigned', 'Investigating'];
const RESOLVED_STATUSES = ['Resolved', 'Closed'];

module.exports = {
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  INCIDENT_ENVIRONMENTS,
  ALLOWED_STATUS_TRANSITIONS,
  OPEN_STATUSES,
  RESOLVED_STATUSES,
};
