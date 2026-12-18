# OpsDesk — Engineering Incident Management & Resolution Platform

OpsDesk is a full-stack MERN (MongoDB, Express 5, React 19, Node.js) engineering incident management platform built for operations teams to report, triage, investigate, track SLAs, and resolve production incidents with role-based access control and audit trails.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Statement](#2-problem-statement)
3. [Project Objectives](#3-project-objectives)
4. [Key Features](#4-key-features)
5. [Technology Stack](#5-technology-stack)
6. [Architecture Diagram](#6-architecture-diagram)
7. [Application Workflow](#7-application-workflow)
8. [User Roles & Permissions](#8-user-roles--permissions)
9. [Database Collections & Relationships](#9-database-collections--relationships)
10. [SLA Policy Rules](#10-sla-policy-rules)
11. [API Overview](#11-api-overview)
12. [Prerequisites](#12-prerequisites)
13. [Installation Instructions](#13-installation-instructions)
14. [Environment Variable Setup](#14-environment-variable-setup)
15. [Backend Startup Instructions](#15-backend-startup-instructions)
16. [Frontend Startup Instructions](#16-frontend-startup-instructions)
17. [Test Instructions](#17-test-instructions)
18. [Demo Account Setup (No Hardcoded Passwords)](#18-demo-account-setup-no-hardcoded-passwords)
19. [Screenshots](#19-screenshots)
20. [Known Limitations](#20-known-limitations)
21. [CodeZero Activities & Reflections](#21-codezero-activities--reflections)
22. [AI-Assisted Development Reflection](#22-ai-assisted-development-reflection)
23. [Future Enhancements](#23-future-enhancements)

---

## 1. Project Overview

OpsDesk centralizes engineering incident intake, severity classification, engineer assignment, root-cause documentation, SLA monitoring, in-app notifications, and chronological audit logging behind JWT authentication and server-enforced Role-Based Access Control (RBAC).

---

## 2. Problem Statement

Engineering teams often triage production outages across fragmented chat threads, spreadsheets, and ad-hoc issue trackers. Without structured workflow transitions, ownership visibility, SLA countdowns, and immutable audit trails, critical incidents risk missed handoffs, delayed resolution, and incomplete post-incident records.

---

## 3. Project Objectives

- Provide a fast, responsive incident command center with dark and light themes.
- Enforce secure JWT authentication and strict backend RBAC across `Admin`, `Engineer`, and `Reporter` roles.
- Persist incidents, sequential incident IDs (`INC-XXXX`), comments, notifications, and audit events in MongoDB Atlas.
- Track severity-based SLA response and resolution deadlines automatically on the server.
- Derive all dashboard KPIs, charts, MTTR metrics, and team workload counts from live database records.

---

## 4. Key Features

- **JWT Authentication & Session Restoration**: Registration (`Reporter`-only enforcement), login, bcrypt hashing (`12` rounds), Bearer token verification, inactive-user rejection, `/api/auth/me` session rehydration, and sliding-window authentication rate limiting (`HTTP 429`).
- **Full Incident Lifecycle**: `New → Assigned → Investigating → Resolved → Closed` (with explicit reopening to `Investigating`), sequential `INC-XXXX` IDs via an atomic MongoDB counter, URL-synced deep links (`?incident=INC-XXXX`) with copy-link support, root cause & resolution summaries, and Admin soft-archival (`isArchived: true`) that preserves audit history.
- **Search, Filtering, Sorting & Pagination**: Server-side search by `incidentId` or `title`, multi-facet filtering (`severity`, `status`, `category`, `assignee`), sorting, and page-based pagination.
- **Severity-Based SLA Tracking**: Automated `responseDeadline`, `resolutionDeadline`, `firstRespondedAt`, and live status (`On Track`, `At Risk`, `Breached`).
- **In-App Notifications**: Database-backed notifications for assignments, status updates, resolutions, and comments with unread indicators, background focus/interval refresh, per-item read marking, and mark-all-read support.
- **Live Analytics & Dashboard**: Real-time KPI summary cards, 14-day created vs. resolved trend chart, severity distribution donut chart, weekly MTTR trend, service volume breakdown, and SLA compliance summary.
- **Team Directory & Admin Access Control**: Live user roster with active/resolved incident counts, role/search filters, and Admin-only role/active-status management (`PATCH /api/users/:id`).
- **Reliability & CI Automation**: React `ErrorBoundary` recovery UI, graceful `SIGINT`/`SIGTERM` server shutdown, and a GitHub Actions CI workflow (`.github/workflows/ci.yml`) running unit tests, `oxlint`, and production builds.

---

## 5. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, React Router 7, Axios, Framer Motion, Lucide React, Recharts, Oxlint |
| **Backend** | Node.js 26, Express 5, Mongoose 9, `bcryptjs`, `jsonwebtoken`, `express-validator`, `helmet`, `cors`, `morgan` |
| **Database** | MongoDB Atlas (Mongoose ODM) |
| **Testing** | Node.js built-in test runner (`node --test` + `node:assert/strict`) |

---

## 6. Architecture Diagram

```mermaid
flowchart LR
  User["Browser (React 19 + Vite)"] -->|Axios + Bearer JWT| API["Express 5 API Server"]
  subgraph Middleware["Security & Validation Pipeline"]
    Helmet["Helmet & CORS"]
    RateLimit["Auth Rate Limiter"]
    AuthMW["JWT Protect Middleware"]
    RoleMW["RBAC Authorize Middleware"]
    ValMW["express-validator"]
  end
  API --> Middleware
  Middleware --> Controllers["Controllers (Auth, Incidents, Users, Notifications)"]
  Controllers --> SLA["SLA Calculator (slaUtils)"]
  Controllers --> DB[("MongoDB Atlas")]
  DB --> Collections["Users | Incidents | IncidentActivities | Notifications | Counters"]
```

---

## 7. Application Workflow

1. **Authentication**: Unauthenticated visitors are redirected to `/login` (or `/register`, which always provisions `Reporter` accounts). On refresh, `AuthProvider` verifies the stored JWT via `GET /api/auth/me`.
2. **Incident Intake**: Any authenticated user creates an incident (`POST /api/incidents`). The server assigns a sequential `INC-XXXX` identifier, records `createdBy`, computes SLA deadlines, and logs an `Incident` audit entry.
3. **Triage & Investigation**: An `Admin` assigns an `Engineer` (or `Admin`), automatically transitioning `New → Assigned` and dispatching an `Assignment` notification. Responders update status (`Assigned → Investigating → Resolved → Closed`), adjust severity, and document `rootCause` and `resolutionSummary`.
4. **Collaboration & Audit**: Permitted users post comments (`POST /api/incidents/:id/comments`) and review the chronological investigation timeline (`IncidentActivity`) and in-app notification popover.
5. **Archival**: An `Admin` can soft-archive an incident (`DELETE /api/incidents/:id`), removing it from active queues while preserving its audit trail in Activity Logs.

---

## 8. User Roles & Permissions

| Capability | Admin | Engineer | Reporter |
| :--- | :---: | :---: | :---: |
| Register publicly | — | — | Yes (default role) |
| Create incidents | Yes | Yes | Yes |
| View all non-archived incidents | Yes | Yes | Own incidents only |
| Search, filter, paginate & view stats | Yes (global) | Yes (global) | Own incidents only |
| Update status, severity, root cause & resolution | Yes | Yes | No (`403`) |
| Assign / reassign engineers | Yes | No (`403`) | No (`403`) |
| Add comments | Yes | Yes | Own incidents only |
| Archive incidents (`DELETE /api/incidents/:id`) | Yes | No (`403`) | No (`403`) |
| Manage user roles & active status (`PATCH /api/users/:id`) | Yes (non-self) | No (`403`) | No (`403`) |

---

## 9. Database Collections & Relationships

- **`users` (`User`)**: `name`, `email` (unique), `password` (`select: false`, bcrypt hash), `role` (`Admin | Engineer | Reporter`), `isActive`, `avatar`, timestamps.
- **`counters` (`Counter`)**: `_id: "incidentId"`, atomic `seq` counter for unique `INC-XXXX` IDs.
- **`incidents` (`Incident`)**: `incidentId` (unique), `title`, `description`, `category`, `severity`, `status`, `service`, `environment`, `rootCause`, `resolutionSummary`, `createdBy` → `User`, `assignedTo` → `User`, `updatedBy` → `User`, `archivedBy` → `User`, `firstRespondedAt`, `responseDeadline`, `resolutionDeadline`, `resolvedAt`, `closedAt`, `isArchived`, embedded `comments` (`author` → `User`, `text`, `createdAt`), timestamps, and indexes.
- **`incidentactivities` (`IncidentActivity`)**: `incident` → `Incident`, `incidentId`, `actor` → `User`, `type`, `action`, `detail`, `changes`, `createdAt`.
- **`notifications` (`Notification`)**: `recipient` → `User`, `actor` → `User`, `incident` → `Incident`, `incidentId`, `type`, `title`, `message`, `isRead`, `readAt`, timestamps.

---

## 10. SLA Policy Rules

SLA targets are enforced server-side in `server/utils/slaUtils.js`:

| Severity | Response Target | Resolution Target |
| :--- | :---: | :---: |
| **Critical** | 15 minutes | 2 hours |
| **High** | 30 minutes | 4 hours |
| **Medium** | 2 hours | 24 hours |
| **Low** | 4 hours | 72 hours |

- **Breached**: Active incident exceeded `resolutionDeadline` (or exceeded `responseDeadline` while still `New`), or finished incident resolved/closed after `resolutionDeadline`.
- **At Risk**: Active incident has reached ≥ 75% of its resolution window (or ≥ 75% of response window while `New`).
- **On Track**: Within all target thresholds.

---

## 11. API Overview

### Health & Authentication
- `GET /api/health` — API & MongoDB connection status.
- `POST /api/auth/register` — Public `Reporter` registration (rate-limited, rejects `role !== "Reporter"`).
- `POST /api/auth/login` — User login returning JWT & safe user profile (rate-limited).
- `GET /api/auth/me` — Protected current-user profile endpoint.

### Incidents & Analytics
- `GET /api/incidents` — Paginated incidents (`page`, `limit`, `search`, `status`, `severity`, `category`, `assignee`, `sortBy`, `sortOrder`).
- `GET /api/incidents/stats` — Live KPIs, SLA summary, severity/status distributions, 14-day trend, service volume, weekly MTTR, and preserved audit logs.
- `GET /api/incidents/:id` — Incident details (by `_id` or `INC-XXXX`) with populated users, comments, SLA status, and chronological timeline.
- `POST /api/incidents` — Create incident (`Admin` may optionally supply `assignedTo`).
- `PATCH /api/incidents/:id` — Update permitted fields, status transitions, severity, or `Admin`-only assignment.
- `DELETE /api/incidents/:id` — `Admin`-only soft-archival.
- `POST /api/incidents/:id/comments` — Append investigation comment and emit notification/activity.

### Users & Notifications
- `GET /api/users` — Active team directory with assigned & resolved counts (`includeInactive=true` for Admins).
- `PATCH /api/users/:id` — `Admin`-only role & active status management (prevents self-demotion/deactivation).
- `GET /api/notifications` — Current user's notifications & unread count.
- `PATCH /api/notifications/:id/read` — Mark single notification read.
- `PATCH /api/notifications/read-all` — Mark all notifications read.

---

## 12. Prerequisites

- **Node.js** `v20+` (developed and tested on Node.js `v26.15.0`)
- **npm** (`npm.cmd` on Windows PowerShell if script execution policy restricts `npm.ps1`)
- **MongoDB Atlas** cluster (or local MongoDB URI)

---

## 13. Installation Instructions

```powershell
# 1. Clone the repository
git clone <your-repo-url>
cd Opsdesk

# 2. Install backend dependencies
cd server
npm.cmd install

# 3. Install frontend dependencies
cd ..\client
npm.cmd install
```

---

## 14. Environment Variable Setup

Copy `server/.env.example` to `server/.env` and provide your own values (never commit `server/.env`):

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/opsdesk
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=1d
CLIENT_URL=http://localhost:5173
```

Optional frontend override (`client/.env`, defaults to `http://localhost:5000/api` if omitted):

```env
VITE_API_URL=http://localhost:5000/api
```

---

## 15. Backend Startup Instructions

```powershell
cd C:\Users\joshi\OneDrive\Documents\Opsdesk\server
npm.cmd run dev
```

The API listens on `http://localhost:5000` (health check: `GET http://localhost:5000/api/health`).

---

## 16. Frontend Startup Instructions

In a second terminal:

```powershell
cd C:\Users\joshi\OneDrive\Documents\Opsdesk\client
npm.cmd run dev
```

Open **`http://localhost:5173/`** in your browser.

---

## 17. Test Instructions

### Backend Unit & Integration Tests
```powershell
cd C:\Users\joshi\OneDrive\Documents\Opsdesk\server
npm.cmd run test:unit   # CI-safe unit tests (no database required)
npm.cmd test            # Full unit + MongoDB Atlas integration suite (35 tests)
```

### Frontend Lint & Production Build
```powershell
cd C:\Users\joshi\OneDrive\Documents\Opsdesk\client
npm.cmd run lint
npm.cmd run build
```

---

## 18. Demo Account Setup (No Hardcoded Passwords)

An idempotent setup script (`server/scripts/setupTestEnvironment.js`) creates or safely updates the three role-based test accounts (`Admin`, `Engineer`, `Reporter`) and seeds sample incidents (`INC-1007` through `INC-1010`) without duplicating existing data or altering existing accounts like `Carson Harrison`:

```powershell
cd C:\Users\joshi\OneDrive\Documents\Opsdesk\server
npm.cmd run seed:test
```

Passwords are **never hardcoded or printed to logs**. The script reads optional PowerShell environment overrides (`OPSDESK_ADMIN_PASSWORD`, `OPSDESK_ENGINEER_PASSWORD`, `OPSDESK_REPORTER_PASSWORD`) or generates random 16-character passwords locally and writes them to the git-ignored file `server/.test-credentials.local.json`:

```powershell
Get-Content C:\Users\joshi\OneDrive\Documents\Opsdesk\server\.test-credentials.local.json
```

---

## 19. Screenshots

### Login & Authentication (Light Mode)
![OpsDesk Login](docs/screenshots/01-login.png)

### Dashboard Overview (Light Mode)
![OpsDesk Dashboard](docs/screenshots/02-dashboard-light.png)

### Incident Queue & SLA Status Badges (Dark Mode)
![OpsDesk Incident Queue](docs/screenshots/03-incident-queue-dark.png)

### Create New Incident Modal (Dark Mode)
![Create New Incident Modal](docs/screenshots/04-create-incident-modal.png)

### In-App Notifications Dropdown
![In-App Notifications](docs/screenshots/05-in-app-notifications.png)

### Reliability & SLA Analytics
![Reliability Analytics](docs/screenshots/06-reliability-analytics.png)

### Team Members Directory & Admin Role Controls
![Team Members Admin](docs/screenshots/07-team-members-admin.png)

### CodeZero VS Code Extension Investigation
![CodeZero Investigation](docs/screenshots/08-codezero-investigation.png)

---

## 20. Known Limitations

- **Rate Limiter Storage**: `rateLimitMiddleware.js` uses an in-memory sliding window map, suitable for single-instance Node deployments (multi-instance production scaling would swap in a shared store such as Redis).
- **Notifications Delivery**: Notifications are persisted in MongoDB and refreshed on user actions/navigation rather than pushed over WebSockets (Socket.IO was intentionally excluded from scope).
- **SLA Threshold Configuration**: Severity SLA durations (`15m/2h`, `30m/4h`, `2h/24h`, `4h/72h`) are defined centrally in `server/utils/slaUtils.js` rather than editable via a database settings collection.
- **Browser Automation Environment**: Automated Chrome DevTools verification could not execute in this environment while Chrome remote debugging (`DevToolsActivePort`) was disabled; manual browser verification across Admin and Engineer roles was completed via live UI sessions.

---

## 21. CodeZero Activities & Reflections

### Activity 1 — Incident Creation, Assignment, SLA & Notification Workflow Trace
- **Prompt Submitted to CodeZero (`frigga.code0`)**: *"Trace how `createIncident` and `updateIncident` in `server/controllers/incidentController.js` generate sequential `INC-XXXX` IDs, compute SLA deadlines via `slaUtils.js`, log `IncidentActivity`, and create `Notification` records."*
- **How CodeZero Helped**: Indexed and searched the repository in VS Code (`docs/screenshots/08-codezero-investigation.png`) to locate `createIncident`, `updateIncident`, `getNextIncidentId()`, `buildSlaDeadlines()`, `IncidentActivity.insertMany()`, and `createNotifications()`.
- **Independent Verification**: Inspected `server/controllers/incidentController.js`, `server/models/Counter.js`, `server/utils/slaUtils.js`, and `server/tests/incidents.test.js` (`16/16` tests passing). Confirmed sequential `INC-XXXX` generation and SLA deadline recalculation on severity changes.
- **Outcome**: Validated end-to-end persistence of incident records, SLA deadlines, chronological audit logs, and targeted notifications.

### Activity 2 — Full-Stack Architecture & Request Flow Exploration
- **Prompt Submitted to CodeZero (`frigga.code0`)**: *"Explain the end-to-end request and state flow in OpsDesk from `client/src/context/IncidentsContext.jsx` and `client/src/services/api.js` through `server/server.js` and `server/routes/incidentRoutes.js` to MongoDB."*
- **How CodeZero Helped**: Mapped the complete Client → Axios Interceptor → Express Router → Validation/Auth Middleware → Controller → Mongoose Models (`Incident`, `Counter`, `IncidentActivity`, `Notification`) pipeline across 4 source files.
- **Independent Verification**: Cross-checked `createIncident` in `server/controllers/incidentController.js`: verified CodeZero's summary and clarified that `createIncident` emits an `Assignment` notification only when `assignedTo` is supplied during creation (not on unassigned incident creation), and `updateIncident` sends notifications on status transitions, assignments, and resolutions.
- **Outcome**: Verified accurate synchronization between MongoDB writes, `IncidentsContext` UI refreshes (`fetchIncidents` / `fetchStats`), and notification dispatch.

### Activity 3 — Authentication, RBAC & Rate-Limiting Security Audit
- **Prompt Submitted to CodeZero (`frigga.code0`)**: *"Audit `server/routes/authRoutes.js`, `server/middleware/authMiddleware.js`, `server/middleware/roleMiddleware.js`, `server/middleware/rateLimitMiddleware.js`, `server/routes/incidentRoutes.js`, and `server/routes/userRoutes.js` for authentication, RBAC permissions, and role-escalation protections."*
- **How CodeZero Helped**: Summarized all security controls across the routes and middleware—Bearer JWT verification with active-user checks, `authorize('Admin')` enforcement, `authLimiter` (`15` min window, max `30` requests per IP with `429` + `Retry-After`), Reporter-locked public registration, and self-modification protection on `PATCH /api/users/:id`.
- **Independent Verification**: Reviewed `server/controllers/userController.js` (`listUsers`) directly and verified that all authenticated users can view *active* team members, while the `includeInactive=true` query filter is restricted to `Admin` users (catching a minor phrasing inversion in the AI summary). Verified all RBAC assertions with `npm.cmd test`.
- **Outcome**: Confirmed zero role-escalation paths, proper `401`/`403`/`429` enforcement, and safe Admin-only user management.

### Activity 4 — Frontend Session Persistence & 401 Expiration Handling
- **Prompt Submitted to CodeZero (`frigga.code0`)**: *"Trace how `client/src/context/AuthContext.jsx`, `client/src/components/auth/RouteGuards.jsx`, and `client/src/services/api.js` handle JWT storage, session restoration on page refresh via `GET /api/auth/me`, and automatic logout on HTTP 401 responses."*
- **How CodeZero Helped**: Traced token persistence under `localStorage['opsdesk-auth-token']`, the `isInitializing` guard that prevents route flicker while `GET /api/auth/me` resolves, and the Axios response interceptor callback that clears tokens and sets `authNotice` on `401` errors (excluding `/auth/login` and `/auth/register`).
- **Independent Verification**: Checked `AuthContext.jsx`, `RouteGuards.jsx`, and `api.js` line-by-line, and verified session restoration and `401` redirect behavior via `oxlint` (`0` warnings/errors), `vite build`, and live UI login/refresh walkthroughs.
- **Outcome**: Confirmed smooth session recovery across browser refreshes and immediate cleanup/redirection on expired or invalid tokens.

### Activity 5 — Backend Test Coverage & Edge-Case Review
- **Prompt Submitted to CodeZero (`frigga.code0`)**: *"Review `server/tests/auth.test.js` and `server/tests/incidents.test.js` and summarize which authentication, workflow transition, Reporter isolation, SLA, notification, and Admin RBAC cases are covered, plus any edge cases worth adding."*
- **How CodeZero Helped**: Cataloged coverage across both test suites (JWT validation, rate limiting, role-escalation blocks, sequential IDs, Reporter isolation, search/pagination, workflow transitions, SLA breach logic, notification read states, Admin user role updates, and audit preservation) and suggested concrete edge-case checks.
- **Independent Verification**: Executed `cd server; npm.cmd test` (`30/30` passing across both suites) and cross-checked CodeZero's summary against the actual test files—noting that user role updates use `PATCH /api/users/:id` (not `POST`), frontend `localStorage` behavior lives in `AuthContext.jsx`/`api.js` rather than `auth.test.js`, and archive audit entries log `type: 'Archive'` without a `changes` diff object.
- **Outcome**: Verified full pass status on all `30` backend integration tests and documented future edge-case improvements.

---

## 22. AI-Assisted Development Reflection

AI-assisted tooling accelerated boilerplate wiring, test authoring, and cross-file consistency checks across the MERN stack. Every generated change—especially authentication middleware, MongoDB atomic counters, SLA calculations, RBAC guards, and React context synchronization—was independently reviewed and verified using automated integration tests (`node --test`), static analysis (`oxlint`), and production bundling (`vite build`).

---

## 23. Future Enhancements

- Real-time WebSocket updates for live incident queues and instant notification badges.
- Per-organization configurable SLA policies stored in MongoDB.
- Incident postmortem export (Markdown/PDF) and CSV audit log export.
- Paginated Activity Logs API endpoint for large-scale audit streams.
