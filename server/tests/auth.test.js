const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

require('dotenv').config();

const connectDB = require('../config/db');
const User = require('../models/User');
const { createRateLimiter } = require('../middleware/rateLimitMiddleware');
const { app } = require('../server');

let server;
let baseUrl;
let createdUserId;
let issuedToken;

const testEmail = `opsdesk.test.${Date.now()}@example.com`;
const testPassword = 'TestPassword123!';
const testName = 'Test Reliability Engineer';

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

describe('OpsDesk Auth Integration', () => {
  before(async () => {
    await connectDB();
    server = http.createServer(app);
    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address();
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    if (createdUserId) {
      await User.findByIdAndDelete(createdUserId);
    } else {
      await User.deleteOne({ email: testEmail.toLowerCase() });
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.connection.close();
  });

  it('returns healthy status on GET /api/health', async () => {
    const { status, body } = await request('/api/health');

    assert.equal(status, 200);
    assert.equal(body.success, true);
    assert.equal(body.database, 'connected');
  });

  it('rejects registration with invalid email format (HTTP 400)', async () => {
    const { status, body } = await request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: testName,
        email: 'not-a-valid-email',
        password: testPassword,
      }),
    });

    assert.equal(status, 400);
    assert.equal(body.success, false);
    assert.ok(Array.isArray(body.errors));
    assert.ok(body.errors.some((err) => err.field === 'email'));
  });

  it('rejects login with invalid email format (HTTP 400)', async () => {
    const { status, body } = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'invalid-email',
        password: testPassword,
      }),
    });

    assert.equal(status, 400);
    assert.equal(body.success, false);
    assert.ok(Array.isArray(body.errors));
    assert.ok(body.errors.some((err) => err.field === 'email'));
  });

  it('rejects public registration attempting to select Admin or Engineer roles (HTTP 400)', async () => {
    for (const forbiddenRole of ['Admin', 'Engineer']) {
      const { status, body } = await request('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: testName,
          email: `role.escalation.${forbiddenRole.toLowerCase()}.${Date.now()}@example.com`,
          password: testPassword,
          role: forbiddenRole,
        }),
      });

      assert.equal(status, 400);
      assert.equal(body.success, false);
    }
  });

  it('registers a new user and returns JWT + safe user profile', async () => {
    const { status, body } = await request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: testName,
        email: testEmail,
        password: testPassword,
      }),
    });

    assert.equal(status, 201);
    assert.equal(body.success, true);
    assert.equal(typeof body.token, 'string');
    assert.ok(body.token.length > 0);
    assert.equal(body.user.name, testName);
    assert.equal(body.user.email, testEmail.toLowerCase());
    assert.equal(body.user.role, 'Reporter');
    assert.equal('password' in body.user, false);

    createdUserId = body.user.id;
    issuedToken = body.token;
  });

  it('rejects duplicate registration with HTTP 409', async () => {
    const { status, body } = await request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: testName,
        email: testEmail,
        password: testPassword,
      }),
    });

    assert.equal(status, 409);
    assert.equal(body.success, false);
  });

  it('logs in with valid credentials and returns JWT + user profile', async () => {
    const { status, body } = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: testEmail,
        password: testPassword,
      }),
    });

    assert.equal(status, 200);
    assert.equal(body.success, true);
    assert.equal(typeof body.token, 'string');
    assert.equal(body.user.email, testEmail.toLowerCase());
    assert.equal('password' in body.user, false);

    issuedToken = body.token;
  });

  it('rejects invalid login credentials with HTTP 401', async () => {
    const { status, body } = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: testEmail,
        password: 'WrongPassword999!',
      }),
    });

    assert.equal(status, 401);
    assert.equal(body.success, false);
  });

  it('rejects GET /api/auth/me with missing token (HTTP 401)', async () => {
    const { status, body } = await request('/api/auth/me');

    assert.equal(status, 401);
    assert.equal(body.success, false);
  });

  it('rejects GET /api/auth/me with invalid token (HTTP 401)', async () => {
    const { status, body } = await request('/api/auth/me', {
      headers: {
        Authorization: 'Bearer invalid.jwt.token',
      },
    });

    assert.equal(status, 401);
    assert.equal(body.success, false);
  });

  it('rejects GET /api/auth/me with expired token (HTTP 401)', async () => {
    const expiredToken = jwt.sign(
      { id: createdUserId },
      process.env.JWT_SECRET,
      { expiresIn: '-10s' }
    );

    const { status, body } = await request('/api/auth/me', {
      headers: {
        Authorization: `Bearer ${expiredToken}`,
      },
    });

    assert.equal(status, 401);
    assert.equal(body.success, false);
  });

  it('returns authenticated user profile on GET /api/auth/me without password', async () => {
    const { status, body } = await request('/api/auth/me', {
      headers: {
        Authorization: `Bearer ${issuedToken}`,
      },
    });

    assert.equal(status, 200);
    assert.equal(body.success, true);
    assert.equal(body.user.id, createdUserId);
    assert.equal(body.user.email, testEmail.toLowerCase());
    assert.equal(body.user.name, testName);
    assert.equal('password' in body.user, false);
  });

  it('rejects GET /api/auth/me for inactive accounts (HTTP 401)', async () => {
    await User.findByIdAndUpdate(createdUserId, { isActive: false });

    const { status, body } = await request('/api/auth/me', {
      headers: {
        Authorization: `Bearer ${issuedToken}`,
      },
    });

    assert.equal(status, 401);
    assert.equal(body.success, false);
  });

  it('enforces authentication rate limiting with HTTP 429 and Retry-After', () => {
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

    const req = { ip: '127.0.0.99' };
    let nextCount = 0;
    const next = () => {
      nextCount += 1;
    };

    limiter(req, makeRes(), next);
    limiter(req, makeRes(), next);
    const blockedRes = makeRes();
    limiter(req, blockedRes, next);

    assert.equal(nextCount, 2);
    assert.equal(blockedRes.statusCode, 429);
    assert.equal(blockedRes.body.success, false);
    assert.ok(blockedRes.headers['Retry-After']);
  });
});
