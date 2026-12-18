const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const {
  SLA_TARGETS_MINUTES,
  getSlaTargets,
  buildSlaDeadlines,
  computeSlaInfo,
} = require('../utils/slaUtils');
const {
  INCIDENT_STATUSES,
  ALLOWED_STATUS_TRANSITIONS,
} = require('../utils/incidentConstants');
const { createRateLimiter } = require('../middleware/rateLimitMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

describe('OpsDesk Unit Tests (CI-Safe)', () => {
  it('computes severity-based SLA targets and deadlines accurately', () => {
    assert.deepEqual(getSlaTargets('Critical'), SLA_TARGETS_MINUTES.Critical);
    assert.deepEqual(getSlaTargets('Unknown'), SLA_TARGETS_MINUTES.Medium);

    const base = new Date('2026-12-18T00:00:00Z');
    const criticalDeadlines = buildSlaDeadlines(base, 'Critical');
    assert.equal(criticalDeadlines.responseDeadline.getTime() - base.getTime(), 15 * 60000);
    assert.equal(criticalDeadlines.resolutionDeadline.getTime() - base.getTime(), 120 * 60000);
  });

  it('evaluates On Track, At Risk, and Breached SLA states', () => {
    const createdAt = new Date('2026-12-18T00:00:00Z');
    const deadlines = buildSlaDeadlines(createdAt, 'Critical');

    const onTrack = computeSlaInfo(
      {
        severity: 'Critical',
        status: 'Assigned',
        createdAt,
        firstRespondedAt: new Date('2026-12-18T00:05:00Z'),
        ...deadlines,
      },
      new Date('2026-12-18T00:30:00Z')
    );
    assert.equal(onTrack.status, 'On Track');
    assert.equal(onTrack.responseMet, true);

    const atRisk = computeSlaInfo(
      {
        severity: 'Critical',
        status: 'Investigating',
        createdAt,
        firstRespondedAt: new Date('2026-12-18T00:05:00Z'),
        ...deadlines,
      },
      new Date('2026-12-18T01:40:00Z')
    );
    assert.equal(atRisk.status, 'At Risk');

    const breached = computeSlaInfo(
      {
        severity: 'Critical',
        status: 'New',
        createdAt,
        ...deadlines,
      },
      new Date('2026-12-18T00:20:00Z')
    );
    assert.equal(breached.status, 'Breached');
    assert.equal(breached.responseMet, false);
  });

  it('validates incident status workflow transitions map', () => {
    for (const status of INCIDENT_STATUSES) {
      assert.ok(Array.isArray(ALLOWED_STATUS_TRANSITIONS[status]));
    }
    assert.ok(ALLOWED_STATUS_TRANSITIONS.New.includes('Assigned'));
    assert.ok(!ALLOWED_STATUS_TRANSITIONS.New.includes('Closed'));
    assert.ok(ALLOWED_STATUS_TRANSITIONS.Resolved.includes('Closed'));
    assert.ok(ALLOWED_STATUS_TRANSITIONS.Resolved.includes('Investigating'));
  });

  it('enforces authorize RBAC middleware cleanly', () => {
    const adminOnly = authorize('Admin');
    const makeRes = () => ({
      statusCode: 200,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        this.body = payload;
        return this;
      },
    });

    let passed = false;
    adminOnly({ user: { role: 'Admin' } }, makeRes(), () => {
      passed = true;
    });
    assert.equal(passed, true);

    const deniedRes = makeRes();
    let deniedNext = false;
    adminOnly({ user: { role: 'Engineer' } }, deniedRes, () => {
      deniedNext = true;
    });
    assert.equal(deniedNext, false);
    assert.equal(deniedRes.statusCode, 403);
  });

  it('enforces sliding-window rate limiting with HTTP 429 and Retry-After', () => {
    const limiter = createRateLimiter({ windowMs: 60000, max: 2 });
    const makeRes = () => {
      const headers = {};
      return {
        headers,
        statusCode: 200,
        body: null,
        set(k, v) {
          headers[k] = v;
        },
        status(code) {
          this.statusCode = code;
          return this;
        },
        json(payload) {
          this.body = payload;
          return this;
        },
      };
    };

    let allowed = 0;
    const req = { ip: '127.0.0.10' };
    limiter(req, makeRes(), () => {
      allowed += 1;
    });
    limiter(req, makeRes(), () => {
      allowed += 1;
    });
    const blocked = makeRes();
    limiter(req, blocked, () => {
      allowed += 1;
    });

    assert.equal(allowed, 2);
    assert.equal(blocked.statusCode, 429);
    assert.equal(blocked.headers['RateLimit-Limit'], '2');
    assert.equal(blocked.headers['RateLimit-Remaining'], '0');
    assert.ok(Number(blocked.headers['Retry-After']) >= 1);
  });
});
