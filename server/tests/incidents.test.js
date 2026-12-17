const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

require('dotenv').config();

const connectDB = require('../config/db');
const User = require('../models/User');
const Incident = require('../models/Incident');
const IncidentActivity = require('../models/IncidentActivity');
const Notification = require('../models/Notification');
const { computeSlaInfo } = require('../utils/slaUtils');
const { app } = require('../server');

let server;
let baseUrl;

const suffix = Date.now();
let adminUser;
let engineerUser;
let reporterOne;
let reporterTwo;

let adminToken;
let engineerToken;
let reporterOneToken;
let reporterTwoToken;

const createdIncidentObjectIds = [];

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const body = await response.json();
  return { status: response.status, body };
}

function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}

describe('OpsDesk Core Incident Management Integration', () => {
  before(async () => {
    await connectDB();
    server = http.createServer(app);
    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address();
    baseUrl = `http://127.0.0.1:${address.port}`;

    const hashedPassword = await bcrypt.hash('TestPass123!', 10);

    [adminUser, engineerUser, reporterOne, reporterTwo] = await User.insertMany([
      {
        name: 'Admin Tester',
        email: `admin.inc.${suffix}@example.com`,
        password: hashedPassword,
        role: 'Admin',
        isActive: true,
      },
      {
        name: 'Engineer Tester',
        email: `eng.inc.${suffix}@example.com`,
        password: hashedPassword,
        role: 'Engineer',
        isActive: true,
      },
      {
        name: 'Reporter One',
        email: `rep1.inc.${suffix}@example.com`,
        password: hashedPassword,
        role: 'Reporter',
        isActive: true,
      },
      {
        name: 'Reporter Two',
        email: `rep2.inc.${suffix}@example.com`,
        password: hashedPassword,
        role: 'Reporter',
        isActive: true,
      },
    ]);

    adminToken = jwt.sign({ id: adminUser._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    engineerToken = jwt.sign({ id: engineerUser._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    reporterOneToken = jwt.sign({ id: reporterOne._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    reporterTwoToken = jwt.sign({ id: reporterTwo._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
  });

  after(async () => {
    if (createdIncidentObjectIds.length > 0) {
      await Notification.deleteMany({ incident: { $in: createdIncidentObjectIds } });
      await IncidentActivity.deleteMany({ incident: { $in: createdIncidentObjectIds } });
      await Incident.deleteMany({ _id: { $in: createdIncidentObjectIds } });
    }
    const testUserIds = [adminUser?._id, engineerUser?._id, reporterOne?._id, reporterTwo?._id].filter(Boolean);
    if (testUserIds.length > 0) {
      await User.deleteMany({ _id: { $in: testUserIds } });
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.connection.close();
  });

  let primaryIncident;
  let secondaryIncident;
  let tertiaryIncident;

  it('rejects unauthorized access to incident endpoints (HTTP 401)', async () => {
    const listRes = await request('/api/incidents');
    assert.equal(listRes.status, 401);

    const createRes = await request('/api/incidents', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Unauthorized creation attempt',
        description: 'Should fail without bearer token',
        service: 'Auth Gateway',
      }),
    });
    assert.equal(createRes.status, 401);
  });

  it('rejects invalid incident creation payload (HTTP 400)', async () => {
    const { status, body } = await request('/api/incidents', {
      method: 'POST',
      headers: authHeader(reporterOneToken),
      body: JSON.stringify({
        title: 'Bad',
        description: 'Short',
        severity: 'Extreme',
        service: '',
      }),
    });

    assert.equal(status, 400);
    assert.equal(body.success, false);
    assert.ok(Array.isArray(body.errors));
    assert.ok(body.errors.length >= 3);
  });

  it('creates incidents with readable unique IDs and automatic logged-in reporter', async () => {
    const res1 = await request('/api/incidents', {
      method: 'POST',
      headers: authHeader(reporterOneToken),
      body: JSON.stringify({
        title: `Checkout gateway 502 spike ${suffix}`,
        description: 'Upstream Envoy proxy timeouts detected in eu-west-1 checkout cluster.',
        category: 'Network',
        severity: 'Critical',
        service: 'Checkout API',
        environment: 'Production',
      }),
    });

    assert.equal(res1.status, 201);
    assert.equal(res1.body.success, true);
    assert.match(res1.body.incident.incidentId, /^INC-\d+$/);
    assert.equal(res1.body.incident.status, 'New');
    assert.equal(res1.body.incident.createdBy.id, String(reporterOne._id));
    assert.equal(res1.body.incident.createdBy.name, 'Reporter One');
    assert.equal(res1.body.incident.timeline.length, 1);

    primaryIncident = res1.body.incident;
    createdIncidentObjectIds.push(primaryIncident.id);

    const res2 = await request('/api/incidents', {
      method: 'POST',
      headers: authHeader(reporterTwoToken),
      body: JSON.stringify({
        title: `Replica lag on analytics DB ${suffix}`,
        description: 'Read replica lag exceeded 15 seconds during nightly ETL job.',
        category: 'Database',
        severity: 'High',
        service: 'Postgres Primary',
        environment: 'Production',
      }),
    });
    assert.equal(res2.status, 201);
    secondaryIncident = res2.body.incident;
    createdIncidentObjectIds.push(secondaryIncident.id);

    const res3 = await request('/api/incidents', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        title: `Staging cache eviction storm ${suffix}`,
        description: 'Redis memory fragmentation triggered elevated miss rates in staging.',
        category: 'Performance',
        severity: 'Low',
        service: 'Auth Gateway',
        environment: 'Staging',
      }),
    });
    assert.equal(res3.status, 201);
    tertiaryIncident = res3.body.incident;
    createdIncidentObjectIds.push(tertiaryIncident.id);
  });

  it('retrieves individual incident with populated reporter and timeline', async () => {
    const byId = await request(`/api/incidents/${primaryIncident.id}`, {
      headers: authHeader(engineerToken),
    });
    assert.equal(byId.status, 200);
    assert.equal(byId.body.incident.incidentId, primaryIncident.incidentId);
    assert.equal(byId.body.incident.createdBy.email, reporterOne.email);

    const byReadableId = await request(`/api/incidents/${primaryIncident.incidentId}`, {
      headers: authHeader(reporterOneToken),
    });
    assert.equal(byReadableId.status, 200);
    assert.equal(byReadableId.body.incident.id, primaryIncident.id);
  });

  it('enforces Reporter isolation when viewing incidents', async () => {
    const forbiddenDetail = await request(`/api/incidents/${secondaryIncident.id}`, {
      headers: authHeader(reporterOneToken),
    });
    assert.equal(forbiddenDetail.status, 403);

    const reporterList = await request(`/api/incidents?search=${suffix}`, {
      headers: authHeader(reporterOneToken),
    });
    assert.equal(reporterList.status, 200);
    assert.equal(reporterList.body.incidents.length, 1);
    assert.equal(reporterList.body.incidents[0].id, primaryIncident.id);
  });

  it('supports search, filtering, and pagination', async () => {
    // Search by incidentId
    const idSearch = await request(`/api/incidents?search=${primaryIncident.incidentId}`, {
      headers: authHeader(adminToken),
    });
    assert.equal(idSearch.status, 200);
    assert.equal(idSearch.body.incidents.length, 1);
    assert.equal(idSearch.body.incidents[0].id, primaryIncident.id);

    // Filter by severity + category
    const filtered = await request(
      `/api/incidents?search=${suffix}&severity=High&category=Database`,
      { headers: authHeader(engineerToken) }
    );
    assert.equal(filtered.status, 200);
    assert.equal(filtered.body.incidents.length, 1);
    assert.equal(filtered.body.incidents[0].id, secondaryIncident.id);

    // Pagination over the 3 test incidents
    const page1 = await request(`/api/incidents?search=${suffix}&limit=2&page=1`, {
      headers: authHeader(adminToken),
    });
    assert.equal(page1.status, 200);
    assert.equal(page1.body.incidents.length, 2);
    assert.equal(page1.body.pagination.total, 3);
    assert.equal(page1.body.pagination.totalPages, 2);
    assert.equal(page1.body.pagination.hasNextPage, true);
    assert.equal(page1.body.pagination.hasPrevPage, false);

    const page2 = await request(`/api/incidents?search=${suffix}&limit=2&page=2`, {
      headers: authHeader(adminToken),
    });
    assert.equal(page2.status, 200);
    assert.equal(page2.body.incidents.length, 1);
    assert.equal(page2.body.pagination.hasNextPage, false);
    assert.equal(page2.body.pagination.hasPrevPage, true);
  });

  it('enforces RBAC on assignment, updates, and deletion', async () => {
    // Reporter cannot assign engineer during creation
    const repCreateWithAssignee = await request('/api/incidents', {
      method: 'POST',
      headers: authHeader(reporterOneToken),
      body: JSON.stringify({
        title: `Reporter assign attempt ${suffix}`,
        description: 'Reporter should not be allowed to assign an engineer.',
        service: 'Auth Gateway',
        assignedTo: String(engineerUser._id),
      }),
    });
    assert.equal(repCreateWithAssignee.status, 403);

    // Reporter cannot update incident
    const repPatch = await request(`/api/incidents/${primaryIncident.id}`, {
      method: 'PATCH',
      headers: authHeader(reporterOneToken),
      body: JSON.stringify({ severity: 'Low' }),
    });
    assert.equal(repPatch.status, 403);

    // Reporter cannot archive/delete incident
    const repDelete = await request(`/api/incidents/${primaryIncident.id}`, {
      method: 'DELETE',
      headers: authHeader(reporterOneToken),
    });
    assert.equal(repDelete.status, 403);

    // Reporter cannot comment on another reporter's incident
    const repCommentOther = await request(`/api/incidents/${secondaryIncident.id}/comments`, {
      method: 'POST',
      headers: authHeader(reporterOneToken),
      body: JSON.stringify({ text: 'Unauthorized comment attempt' }),
    });
    assert.equal(repCommentOther.status, 403);

    // Admin cannot assign an incident to a Reporter user
    const adminAssignReporter = await request(`/api/incidents/${primaryIncident.id}`, {
      method: 'PATCH',
      headers: authHeader(adminToken),
      body: JSON.stringify({ assignedTo: String(reporterOne._id) }),
    });
    assert.equal(adminAssignReporter.status, 404);

    // Engineer cannot assign engineer
    const engAssign = await request(`/api/incidents/${primaryIncident.id}`, {
      method: 'PATCH',
      headers: authHeader(engineerToken),
      body: JSON.stringify({ assignedTo: String(engineerUser._id) }),
    });
    assert.equal(engAssign.status, 403);

    // Engineer cannot archive/delete incident
    const engDelete = await request(`/api/incidents/${primaryIncident.id}`, {
      method: 'DELETE',
      headers: authHeader(engineerToken),
    });
    assert.equal(engDelete.status, 403);
  });

  it('allows Admin to assign an engineer and automatically transitions New -> Assigned', async () => {
    const { status, body } = await request(`/api/incidents/${primaryIncident.id}`, {
      method: 'PATCH',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        assignedTo: String(engineerUser._id),
      }),
    });

    assert.equal(status, 200);
    assert.equal(body.incident.assignedTo.id, String(engineerUser._id));
    assert.equal(body.incident.assignedTo.name, 'Engineer Tester');
    assert.equal(body.incident.status, 'Assigned');
  });

  it('rejects invalid status transitions with HTTP 400', async () => {
    // Current status is Assigned; Assigned -> Closed is invalid
    const { status, body } = await request(`/api/incidents/${primaryIncident.id}`, {
      method: 'PATCH',
      headers: authHeader(engineerToken),
      body: JSON.stringify({
        status: 'Closed',
      }),
    });

    assert.equal(status, 400);
    assert.equal(body.success, false);
    assert.match(body.message, /Invalid status transition/i);
  });

  it('allows Engineer to update severity, status, and resolution notes with history tracking', async () => {
    const investigatingRes = await request(`/api/incidents/${primaryIncident.id}`, {
      method: 'PATCH',
      headers: authHeader(engineerToken),
      body: JSON.stringify({
        status: 'Investigating',
        severity: 'High',
        rootCause: 'Connection pool exhaustion on proxy node 3.',
      }),
    });

    assert.equal(investigatingRes.status, 200);
    assert.equal(investigatingRes.body.incident.status, 'Investigating');
    assert.equal(investigatingRes.body.incident.severity, 'High');
    assert.equal(
      investigatingRes.body.incident.rootCause,
      'Connection pool exhaustion on proxy node 3.'
    );

    const resolvedRes = await request(`/api/incidents/${primaryIncident.id}`, {
      method: 'PATCH',
      headers: authHeader(engineerToken),
      body: JSON.stringify({
        status: 'Resolved',
        resolutionSummary: 'Increased pool limit and rolled proxy pods.',
      }),
    });

    assert.equal(resolvedRes.status, 200);
    assert.equal(resolvedRes.body.incident.status, 'Resolved');
    assert.ok(resolvedRes.body.incident.resolvedAt);
  });

  it('adds comments and preserves chronological investigation timeline', async () => {
    const { status, body } = await request(`/api/incidents/${primaryIncident.id}/comments`, {
      method: 'POST',
      headers: authHeader(reporterOneToken),
      body: JSON.stringify({
        text: 'Confirmed checkout error rate dropped back to 0% after rollout.',
      }),
    });

    assert.equal(status, 201);
    assert.equal(body.incident.comments.length, 1);
    assert.equal(body.incident.comments[0].author.id, String(reporterOne._id));
    assert.equal(
      body.incident.comments[0].text,
      'Confirmed checkout error rate dropped back to 0% after rollout.'
    );

    const timeline = body.incident.timeline;
    assert.ok(timeline.length >= 6);
    for (let i = 1; i < timeline.length; i += 1) {
      assert.ok(
        new Date(timeline[i].createdAt).getTime() >=
          new Date(timeline[i - 1].createdAt).getTime()
      );
    }
  });

  it('returns real dashboard statistics and SLA summary from MongoDB records', async () => {
    const { status, body } = await request('/api/incidents/stats', {
      headers: authHeader(adminToken),
    });

    assert.equal(status, 200);
    assert.equal(body.success, true);
    assert.ok(body.stats.total >= 3);
    assert.ok(body.stats.resolved >= 1);
    assert.ok(body.slaSummary);
    assert.equal(typeof body.slaSummary.compliancePercent, 'number');
    assert.ok(Array.isArray(body.severityDistribution));
    assert.ok(Array.isArray(body.trend));
    assert.equal(body.trend.length, 14);
    assert.ok(Array.isArray(body.recentActivity));
    assert.ok(body.recentActivity.length >= 1);
  });

  it('computes severity-based SLA deadlines, first response, and breach detection', async () => {
    assert.ok(primaryIncident.sla);
    assert.equal(primaryIncident.sla.responseTargetMins, 15);
    assert.equal(primaryIncident.sla.resolutionTargetMins, 120);
    assert.ok(primaryIncident.responseDeadline);
    assert.ok(primaryIncident.resolutionDeadline);

    const overdueIncident = {
      severity: 'Critical',
      status: 'New',
      createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000),
      responseDeadline: new Date(Date.now() - 3.75 * 60 * 60 * 1000),
      resolutionDeadline: new Date(Date.now() - 2 * 60 * 60 * 1000),
    };
    const overdueSla = computeSlaInfo(overdueIncident);
    assert.equal(overdueSla.status, 'Breached');
    assert.equal(overdueSla.responseMet, false);
  });

  it('delivers and marks in-app notifications for assignment, status, resolution, and comments', async () => {
    const engNotifRes = await request('/api/notifications', {
      headers: authHeader(engineerToken),
    });
    assert.equal(engNotifRes.status, 200);
    assert.equal(engNotifRes.body.success, true);
    assert.ok(engNotifRes.body.unreadCount >= 2);
    const engTypes = engNotifRes.body.notifications.map((n) => n.type);
    assert.ok(engTypes.includes('Assignment'));
    assert.ok(engTypes.includes('Comment'));

    const firstNotifId = engNotifRes.body.notifications[0].id;
    const markOneRes = await request(`/api/notifications/${firstNotifId}/read`, {
      method: 'PATCH',
      headers: authHeader(engineerToken),
    });
    assert.equal(markOneRes.status, 200);
    assert.equal(markOneRes.body.notification.isRead, true);

    const markAllRes = await request('/api/notifications/read-all', {
      method: 'PATCH',
      headers: authHeader(engineerToken),
    });
    assert.equal(markAllRes.status, 200);
    assert.equal(markAllRes.body.unreadCount, 0);

    const repNotifRes = await request('/api/notifications', {
      headers: authHeader(reporterOneToken),
    });
    assert.equal(repNotifRes.status, 200);
    const repTypes = repNotifRes.body.notifications.map((n) => n.type);
    assert.ok(repTypes.includes('Status'));
    assert.ok(repTypes.includes('Resolution'));
  });

  it('enforces Admin-only user role management and prevents self-demotion', async () => {
    const nonAdminRes = await request(`/api/users/${reporterTwo._id}`, {
      method: 'PATCH',
      headers: authHeader(engineerToken),
      body: JSON.stringify({ role: 'Admin' }),
    });
    assert.equal(nonAdminRes.status, 403);

    const selfModifyRes = await request(`/api/users/${adminUser._id}`, {
      method: 'PATCH',
      headers: authHeader(adminToken),
      body: JSON.stringify({ role: 'Reporter' }),
    });
    assert.equal(selfModifyRes.status, 400);

    const promoteRes = await request(`/api/users/${reporterTwo._id}`, {
      method: 'PATCH',
      headers: authHeader(adminToken),
      body: JSON.stringify({ role: 'Engineer' }),
    });
    assert.equal(promoteRes.status, 200);
    assert.equal(promoteRes.body.user.role, 'Engineer');

    const restoreRes = await request(`/api/users/${reporterTwo._id}`, {
      method: 'PATCH',
      headers: authHeader(adminToken),
      body: JSON.stringify({ role: 'Reporter' }),
    });
    assert.equal(restoreRes.status, 200);
    assert.equal(restoreRes.body.user.role, 'Reporter');
  });

  it('allows Admin to safely archive an incident while preserving audit history', async () => {
    const deleteRes = await request(`/api/incidents/${tertiaryIncident.id}`, {
      method: 'DELETE',
      headers: authHeader(adminToken),
    });
    assert.equal(deleteRes.status, 200);
    assert.equal(deleteRes.body.success, true);

    const fetchAfterDelete = await request(`/api/incidents/${tertiaryIncident.id}`, {
      headers: authHeader(adminToken),
    });
    assert.equal(fetchAfterDelete.status, 404);

    const statsAfterArchive = await request('/api/incidents/stats', {
      headers: authHeader(adminToken),
    });
    assert.equal(statsAfterArchive.status, 200);
    const archivedAuditEntry = statsAfterArchive.body.recentActivity.find(
      (act) => act.incidentId === tertiaryIncident.incidentId && act.type === 'Archive'
    );
    assert.ok(archivedAuditEntry);
    assert.equal(archivedAuditEntry.incidentArchived, true);
  });
});
