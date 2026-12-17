export const INCIDENT_CATEGORIES = [
  'Infrastructure',
  'Application',
  'Database',
  'Security',
  'Network',
  'Performance',
  'Other',
];

export const INCIDENT_SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];

export const INCIDENT_STATUSES = [
  'New',
  'Assigned',
  'Investigating',
  'Resolved',
  'Closed',
];

export const INCIDENT_ENVIRONMENTS = ['Production', 'Staging', 'Development'];

export const SERVICES = [
  'Checkout API',
  'Auth Gateway',
  'Edge Ingress',
  'Postgres Primary',
  'Event Stream',
  'Billing Worker',
  'Search Cluster',
  'Telemetry Pipeline',
];

export const ALLOWED_STATUS_TRANSITIONS = {
  New: ['Assigned', 'Investigating'],
  Assigned: ['Investigating', 'Resolved'],
  Investigating: ['Resolved', 'Assigned'],
  Resolved: ['Closed', 'Investigating'],
  Closed: ['Investigating'],
};
