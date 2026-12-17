const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const connectDB = require('../config/db');
const User = require('../models/User');
const Incident = require('../models/Incident');
const IncidentActivity = require('../models/IncidentActivity');
const { Counter, getNextIncidentId } = require('../models/Counter');

const CREDENTIALS_FILE = path.resolve(__dirname, '../.test-credentials.local.json');

const TEST_ACCOUNTS = [
  {
    key: 'admin',
    name: 'OpsDesk Admin',
    email: 'admin.opsdesk.test@example.com',
    role: 'Admin',
    envVar: 'OPSDESK_ADMIN_PASSWORD',
  },
  {
    key: 'engineer',
    name: 'Alex Morgan',
    email: 'engineer.opsdesk.test@example.com',
    role: 'Engineer',
    envVar: 'OPSDESK_ENGINEER_PASSWORD',
  },
  {
    key: 'reporter',
    name: 'Sarah Williams',
    email: 'reporter.opsdesk.test@example.com',
    role: 'Reporter',
    envVar: 'OPSDESK_REPORTER_PASSWORD',
  },
];

function generateLocalPassword(length = 16) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*_-+=';
  const all = upper + lower + digits + symbols;

  const pick = (charset) => charset[crypto.randomInt(0, charset.length)];
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];

  while (chars.length < length) {
    chars.push(pick(all));
  }

  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

function loadExistingCredentials() {
  try {
    if (!fs.existsSync(CREDENTIALS_FILE)) return {};
    const raw = fs.readFileSync(CREDENTIALS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCredentials(record) {
  fs.writeFileSync(CREDENTIALS_FILE, `${JSON.stringify(record, null, 2)}\n`, {
    encoding: 'utf8',
    mode: 0o600,
  });
}

async function syncIncidentCounter() {
  const existingIncidents = await Incident.find({}, { incidentId: 1 }).lean();
  let maxSeq = 1000;
  for (const inc of existingIncidents) {
    const match = /^INC-(\d+)$/i.exec(inc.incidentId || '');
    if (match) {
      maxSeq = Math.max(maxSeq, parseInt(match[1], 10));
    }
  }

  const current = await Counter.findById('incidentId').lean();
  if (!current || current.seq < maxSeq) {
    await Counter.findByIdAndUpdate(
      'incidentId',
      { $set: { seq: maxSeq } },
      { upsert: true, returnDocument: 'after' }
    );
  }
}

async function ensureTestAccounts(resetPasswords) {
  const existingSaved = loadExistingCredentials();
  const nextSaved = {
    updatedAt: new Date().toISOString(),
    accounts: { ...(existingSaved.accounts || {}) },
  };

  const userDocs = {};
  const summary = [];

  for (const spec of TEST_ACCOUNTS) {
    const envPassword =
      process.env[spec.envVar] || process.env.OPSDESK_TEST_PASSWORD || '';
    const existingUser = await User.findOne({ email: spec.email }).select('+password');

    if (envPassword && envPassword.length < 8) {
      throw new Error(`${spec.envVar} (or OPSDESK_TEST_PASSWORD) must be at least 8 characters.`);
    }

    if (!existingUser) {
      const plainPassword = envPassword || generateLocalPassword();
      const hashedPassword = await bcrypt.hash(plainPassword, 12);

      const created = await User.create({
        name: spec.name,
        email: spec.email,
        password: hashedPassword,
        role: spec.role,
        isActive: true,
      });

      userDocs[spec.key] = created;
      nextSaved.accounts[spec.key] = {
        name: created.name,
        email: created.email,
        role: created.role,
        password: plainPassword,
        source: envPassword ? 'env' : 'generated',
      };
      summary.push({ email: created.email, role: created.role, action: 'created' });
    } else {
      let updatedPassword = false;
      existingUser.name = spec.name;
      existingUser.role = spec.role;
      existingUser.isActive = true;

      if (envPassword || resetPasswords) {
        const plainPassword = envPassword || generateLocalPassword();
        existingUser.password = await bcrypt.hash(plainPassword, 12);
        updatedPassword = true;
        nextSaved.accounts[spec.key] = {
          name: existingUser.name,
          email: existingUser.email,
          role: existingUser.role,
          password: plainPassword,
          source: envPassword ? 'env' : 'generated',
        };
      } else if (nextSaved.accounts[spec.key]) {
        nextSaved.accounts[spec.key].name = existingUser.name;
        nextSaved.accounts[spec.key].role = existingUser.role;
      }

      await existingUser.save();
      userDocs[spec.key] = existingUser;
      summary.push({
        email: existingUser.email,
        role: existingUser.role,
        action: updatedPassword ? 'updated (password rotated)' : 'updated (existing password kept)',
      });
    }
  }

  saveCredentials(nextSaved);
  return { userDocs, summary };
}

async function ensureTestIncidents(userDocs) {
  await syncIncidentCounter();

  const definitions = [
    {
      title: 'Payment Gateway Failure',
      description:
        'Upstream payment processor returning HTTP 502 errors for EU-West checkout transactions.',
      category: 'Network',
      severity: 'Critical',
      status: 'New',
      service: 'Checkout API',
      environment: 'Production',
      createdBy: userDocs.reporter._id,
      assignedTo: null,
      actor: userDocs.reporter,
    },
    {
      title: 'Database Connection Timeout',
      description:
        'Primary Postgres connection pool saturated during high-volume reporting queries, causing checkout read timeouts.',
      category: 'Database',
      severity: 'High',
      status: 'Investigating',
      service: 'Postgres Primary',
      environment: 'Production',
      createdBy: userDocs.reporter._id,
      assignedTo: userDocs.engineer._id,
      actor: userDocs.admin,
    },
    {
      title: 'Login API Latency',
      description:
        'P95 authentication latency in staging elevated above 850ms after token verification cache invalidation.',
      category: 'Performance',
      severity: 'Medium',
      status: 'Assigned',
      service: 'Auth Gateway',
      environment: 'Staging',
      createdBy: userDocs.admin._id,
      assignedTo: userDocs.engineer._id,
      actor: userDocs.admin,
    },
    {
      title: 'Notification Service Failure',
      description:
        'Non-critical webhook notification worker retrying queued digest messages in development environment.',
      category: 'Application',
      severity: 'Low',
      status: 'New',
      service: 'Event Stream',
      environment: 'Development',
      createdBy: userDocs.reporter._id,
      assignedTo: null,
      actor: userDocs.reporter,
    },
  ];

  const summary = [];

  for (const item of definitions) {
    const existing = await Incident.findOne({
      title: item.title,
      isArchived: false,
    }).lean();

    if (existing) {
      summary.push({
        incidentId: existing.incidentId,
        title: existing.title,
        severity: existing.severity,
        environment: existing.environment,
        action: 'already exists (skipped)',
      });
      continue;
    }

    const incidentId = await getNextIncidentId();
    const created = await Incident.create({
      incidentId,
      title: item.title,
      description: item.description,
      category: item.category,
      severity: item.severity,
      status: item.status,
      service: item.service,
      environment: item.environment,
      createdBy: item.createdBy,
      assignedTo: item.assignedTo,
      updatedBy: item.actor._id,
    });

    const activities = [
      {
        incident: created._id,
        incidentId: created.incidentId,
        actor: item.createdBy,
        type: 'Incident',
        action: `created ${item.severity.toLowerCase()} incident`,
        detail: item.title,
      },
    ];

    if (item.assignedTo) {
      activities.push({
        incident: created._id,
        incidentId: created.incidentId,
        actor: userDocs.admin._id,
        type: 'Assignment',
        action: `assigned to ${userDocs.engineer.name}`,
        detail: `Unassigned -> ${userDocs.engineer.name}`,
        changes: {
          field: 'assignedTo',
          from: 'Unassigned',
          to: userDocs.engineer.name,
        },
      });
    }

    if (item.status === 'Investigating') {
      activities.push({
        incident: created._id,
        incidentId: created.incidentId,
        actor: userDocs.engineer._id,
        type: 'Status',
        action: 'changed status from Assigned to Investigating',
        detail: `Investigation started by ${userDocs.engineer.name}`,
        changes: {
          field: 'status',
          from: 'Assigned',
          to: 'Investigating',
        },
      });
    }

    await IncidentActivity.insertMany(activities);

    summary.push({
      incidentId: created.incidentId,
      title: created.title,
      severity: created.severity,
      environment: created.environment,
      action: 'created',
    });
  }

  return summary;
}

async function main() {
  const resetPasswords =
    process.argv.includes('--reset-passwords') ||
    process.env.OPSDESK_RESET_TEST_PASSWORDS === 'true';

  await connectDB();

  try {
    const { userDocs, summary: accountSummary } = await ensureTestAccounts(resetPasswords);
    const incidentSummary = await ensureTestIncidents(userDocs);

    console.log('\nTest Accounts Summary:');
    for (const acc of accountSummary) {
      console.log(`- ${acc.role}: ${acc.email} [${acc.action}]`);
    }

    console.log('\nTest Incidents Summary:');
    for (const inc of incidentSummary) {
      console.log(
        `- ${inc.incidentId}: ${inc.title} (${inc.severity} / ${inc.environment}) [${inc.action}]`
      );
    }

    console.log(
      `\nLocal credentials stored in git-ignored file: ${path.relative(process.cwd(), CREDENTIALS_FILE)}`
    );
    console.log('Note: Passwords are never printed to logs.');
  } finally {
    await mongoose.connection.close();
  }
}

main().catch((error) => {
  console.error('Setup failed:', error.message);
  process.exit(1);
});
