# ConfigChange Log

**Application Settings Change Tracker with Controlled Approvals, Before/After Comparisons, and Immutable Audit History**

[![MongoDB Atlas](https://img.shields.io/badge/Database-MongoDB%20Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/atlas)
[![Express.js](https://img.shields.io/badge/Backend-Express%204.21-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![React](https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite%208-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Runtime-Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![JWT Auth](https://img.shields.io/badge/Auth-JWT%20%2B%20RBAC-2563EB?style=for-the-badge&logo=jsonwebtokens&logoColor=white)](https://jwt.io/)
[![Tests](https://img.shields.io/badge/Backend%20Tests-172%20Passed-16A34A?style=for-the-badge)](#16-testing-results)

---

## Table of Contents

1. [Project Title and Introduction](#1-project-title-and-introduction)
2. [Project Overview](#2-project-overview)
3. [Problem Statement](#3-problem-statement)
4. [Key Features](#4-key-features)
5. [Technology Stack](#5-technology-stack)
6. [System Architecture](#6-system-architecture)
7. [User Roles & Permissions](#7-user-roles--permissions)
8. [How the Application Works](#8-how-the-application-works)
9. [Database Design](#9-database-design)
10. [API Endpoints](#10-api-endpoints)
11. [Project Folder Structure](#11-project-folder-structure)
12. [Installation and Setup Instructions (Windows PowerShell)](#12-installation-and-setup-instructions-windows-powershell)
13. [Environment Variables](#13-environment-variables)
14. [How to Run the Application](#14-how-to-run-the-application)
15. [Deployment Guide (MongoDB Atlas, Render & Vercel)](#15-deployment-guide-mongodb-atlas-render--vercel)
16. [Testing Results](#16-testing-results)
17. [Security Features](#17-security-features)
18. [Future Enhancements](#18-future-enhancements)
19. [Author and GitHub Repository](#19-author-and-github-repository)

---

## 1. Project Title and Introduction

**ConfigChange Log** is a full-stack **MERN** (MongoDB Atlas, Express.js, React.js, Node.js) governance application designed for managing application configuration settings with strict change control, mandatory justification, role-based approvals, and permanent audit trails.

Rather than letting configuration values be edited silently without accountability, ConfigChange Log separates **proposing** a change from **approving** it and records every approved or rejected transition in an immutable history log.

---

## 2. Project Overview

ConfigChange Log functions as a centralized **Settings Register & Change Governance Portal**:

- **Administrators** register application settings and approve or reject incoming configuration proposals.
- **Editors** browse registered settings and submit change requests with typed values and mandatory explanations.
- **Viewers** inspect the current settings register, dashboard summary metrics, and completed audit history in read-only mode.
- **MongoDB Atlas + Mongoose** enforces schema-level type validation, atomic change application, and pre-save immutability guards so finalized audit records cannot be altered retroactively.

---

## 3. Problem Statement

Engineering and operations teams frequently update runtime flags, timeouts, webhook endpoints, and feature toggles without documenting:

- **Who** requested or approved the change,
- **Why** the change was necessary,
- **What** the exact previous value was before the change took effect, and
- **When** the modification was reviewed and applied.

Uncontrolled configuration edits lead to silent production regressions, difficult rollbacks, and compliance gaps. **ConfigChange Log** solves this by enforcing a **propose -> review -> apply -> audit** workflow backed by JWT authentication and server-enforced Role-Based Access Control (RBAC).

---

## 4. Key Features

- **Dashboard Overview**: Real-time statistics from `GET /api/dashboard/stats` (total settings, pending/approved/rejected counts, and recent activity feed).
- **Controlled Settings Register**: View, search by keyword/name/key, and filter settings by category; Admin-only setting creation (`string`, `number`, `boolean`, `JSON`) with strict value-to-type validation.
- **Change Proposal Workflow**: Admins and Editors propose value updates with a mandatory reason (minimum 5 characters) while automatically snapshotting `oldValue`.
- **Approval & Rejection Panel**: Admin-only review queue with confirmation dialogs, optional/recommended reviewer comments, and instant synchronization.
- **Side-by-Side Before & After Comparison (`DiffViewer`)**: Formatted comparison views for scalars, booleans, and JSON objects.
- **Immutable Audit History**: Chronological trail of finalized (`approved` / `rejected`) changes showing old value, proposed value, reason, requester, reviewer, review comments, and timestamps, with status, setting, and keyword filtering.
- **Authentication & RBAC**: JWT Bearer authentication, `bcryptjs` password hashing, self-registration restricted to the `viewer` role, and role-aware React Router navigation.
- **SaaS Dashboard UX**: Dark navy sidebar (`#0a0f1d`), clean light workspace, blue accents (`#2563eb`), responsive mobile drawer, toast notifications, loading spinners, empty states, and live backend health status indicator.

---

## 5. Technology Stack

### Frontend (`/frontend`)

| Technology | Version | Purpose |
| :--- | :--- | :--- |
| **React** | `19.3.1` | Component-based UI architecture |
| **Vite** | `8.3.6` | Fast development server and production bundler |
| **React Router (`react-router-dom`)** | `7.18.5` | Client-side routing and role-protected route guards |
| **Axios** | `1.21.0` | HTTP client with JWT request & 401 session-expiry interceptors |
| **Lucide React** | `1.70.0` | Crisp SVG icon library |
| **Custom CSS (`App.css`, `index.css`)** | — | Responsive SaaS dashboard layout and styling |
| **Oxlint** | `1.90.0` | Fast frontend linter |

### Backend (`/backend`)

| Technology | Version | Purpose |
| :--- | :--- | :--- |
| **Node.js** | LTS | JavaScript server runtime |
| **Express.js** | `4.21.2` | Modular REST API server & middleware pipeline |
| **Mongoose** | `8.9.5` | MongoDB ODM, schema validation, and immutability hooks |
| **MongoDB Atlas** | Cloud | Persistent managed MongoDB database |
| **JSON Web Token (`jsonwebtoken`)** | `9.0.3` | Stateless JWT signing and verification |
| **Bcrypt (`bcryptjs`)** | `3.0.3` | Salted password hashing (10 salt rounds) |
| **CORS (`cors`)** | `2.8.5` | Cross-origin resource sharing |
| **Morgan (`morgan`)** | `1.10.0` | HTTP request logger in development |
| **Dotenv (`dotenv`)** | `16.4.7` | Environment variable management |
| **Supertest + `mongodb-memory-server`** | `7.3.2` / `11.3.0` | Automated API, Auth, and Model test suites |

---

## 6. System Architecture

```mermaid
flowchart LR
    UI["React + Vite Frontend<br/>(localhost:5173)"]
    API["Axios Client<br/>(+ JWT Bearer Interceptor)"]
    EXP["Express.js REST API<br/>(localhost:5000/api)"]
    AUTH["Auth & RBAC Middleware<br/>(protect, authorize)"]
    CTRL["Controllers<br/>(auth, settings, changes, history, dashboard)"]
    ODM["Mongoose Schemas & Hooks<br/>(User, Setting, ChangeRequest)"]
    ATLAS["MongoDB Atlas Cloud<br/>(ConfigChangeLog DB)"]

    UI --> API
    API -->|HTTP / JSON| EXP
    EXP --> AUTH
    AUTH --> CTRL
    CTRL --> ODM
    ODM -->|SRV + TLS| ATLAS
```

- **Separation of Concerns**: Frontend (`/frontend`) and Backend (`/backend`) live in independent directories with clean service and controller layers.
- **DNS Reliability for Atlas SRV**: `server.js`, `config/db.js`, `test_atlas_connection.js`, and `utils/seedData.js` configure `dns.setServers(['8.8.8.8', '1.1.1.1'])` before Mongoose initialization to prevent `querySrv ECONNREFUSED` issues on Windows DNS resolvers.
- **Authoritative Server Security**: Frontend hides unauthorized navigation links and actions for clean UX, while the Express backend enforces every JWT and role check on all protected endpoints.

---

## 7. User Roles & Permissions

### Role Matrix

| Capability / Route | Admin | Editor | Viewer |
| :--- | :---: | :---: | :---: |
| Sign In / View Own Profile (`/api/auth/login`, `/api/auth/me`) | ✅ | ✅ | ✅ |
| View Dashboard Statistics (`/api/dashboard/stats`) | ✅ | ✅ | ✅ |
| View & Search Settings Register (`/api/settings`) | ✅ | ✅ | ✅ |
| View Audit History (`/api/history`) | ✅ | ✅ | ✅ |
| View Change Requests Queue (`/api/changes`) | ✅ | ✅ | ❌ |
| Propose Setting Changes (`POST /api/changes`) | ✅ | ✅ | ❌ |
| Register New Setting (`POST /api/settings`) | ✅ | ❌ | ❌ |
| Approve / Reject Pending Changes (`PATCH /api/changes/:id/approve`, `/reject`) | ✅ | ❌ | ❌ |

> **Self-Registration Policy**: Public registration (`POST /api/auth/register`) strictly creates **`viewer`** accounts. Supplying `role: "admin"`, `role: "editor"`, or any non-viewer role in the registration payload is rejected with `400 Bad Request`.

### Local Development Seeded Demo Accounts

Running `npm run seed` in `backend/` safely creates three starter accounts (if not already present) for local testing. Demo account credentials are configured directly inside [`backend/utils/seedData.js`](backend/utils/seedData.js):

| Role | Account Identifier | Password Source | Intended Use |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@configchange.com` | Configured in `backend/utils/seedData.js` | Full governance workflow, creating settings, approvals/rejections |
| **Editor** | `editor@configchange.com` | Configured in `backend/utils/seedData.js` | Viewing settings and submitting change requests |
| **Viewer** | `viewer@configchange.com` | Configured in `backend/utils/seedData.js` | Read-only inspection of settings, dashboard, and history |

*(These seeded accounts are local development fixtures only; customize or remove them before deploying to production.)*

---

## 8. How the Application Works

1. **Authenticate**: A user logs in via `/login` (or registers a new Viewer account via `/register`). The backend verifies credentials via `bcryptjs`, issues a signed JWT, and the Axios client attaches `Authorization: Bearer <token>` to subsequent requests.
2. **Register Settings (Admin)**: An Admin creates a setting with a unique uppercase `settingKey`, `dataType` (`string`, `number`, `boolean`, or `JSON`), `category`, `description`, and initial `currentValue`. Mongoose validates that `currentValue` matches `dataType`.
3. **Propose a Change (Admin or Editor)**: From the Settings Register, an Admin or Editor submits a proposed new value along with a mandatory `reason` (>= 5 characters). The backend snapshots `Setting.currentValue` into `ChangeRequest.oldValue` and sets `status: "pending"`.
4. **Review & Decide (Admin Only)**:
   - **Approve**: Marks the request `approved`, records `reviewedBy`, `reviewedAt`, and `reviewComment`, and updates `Setting.currentValue` and `Setting.updatedBy` (using MongoDB transactions when supported by replica sets, with atomic sequential fallback).
   - **Reject**: Marks the request `rejected`, records reviewer details and `reviewComment`, and leaves `Setting.currentValue` **completely untouched**.
5. **Audit Trail**: Finalized requests appear in **Audit History** with full before-and-after diffs. Mongoose pre-save hooks prevent altering `status`, `oldValue`, `proposedValue`, `reason`, `setting`, or `requestedBy` once finalized.

---

## 9. Database Design

Three Mongoose models are defined under `backend/models/`:

### 1. `User` (`backend/models/User.js`)

| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `name` | `String`, required, 2–100 chars | Trimmed display name |
| `email` | `String`, required, unique, lowercase, indexed | Regex-validated email format |
| `password` | `String`, required, min 6 chars | Hashed automatically with `bcryptjs` in `pre('save')`; stripped by `toJSON()` |
| `role` | `String`, enum `['admin', 'editor', 'viewer']` | Defaults to `'viewer'` |
| `timestamps` | `createdAt`, `updatedAt` | Automatically managed by Mongoose |

### 2. `Setting` (`backend/models/Setting.js`)

| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `settingName` | `String`, required, max 120 chars | Human-readable label |
| `settingKey` | `String`, required, unique, uppercase, indexed | Pattern `/^[A-Z0-9_.-]+$/` |
| `description` | `String`, max 500 chars | Optional context |
| `currentValue` | `Mixed`, required | Custom validator ensures type matches `dataType` |
| `dataType` | `String`, enum `['string', 'number', 'boolean', 'JSON']` | Defaults to `'string'` |
| `category` | `String`, indexed | Defaults to `'General'` |
| `createdBy` | `ObjectId` ref `'User'` | Creator reference |
| `updatedBy` | `ObjectId` ref `'User'` | Last approving/updating Admin reference |
| `timestamps` | `createdAt`, `updatedAt` | Automatically managed |

### 3. `ChangeRequest` (`backend/models/ChangeRequest.js`)

| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `setting` | `ObjectId` ref `'Setting'`, required, indexed | Immutable after creation |
| `oldValue` | `Mixed`, required | Snapshot at submission; immutable |
| `proposedValue` | `Mixed`, required | Validated against target `Setting.dataType` |
| `reason` | `String`, required, 5–1000 chars | Mandatory justification |
| `requestedBy` | `ObjectId` ref `'User'`, required, indexed | Submitting user |
| `reviewedBy` | `ObjectId` ref `'User'`, indexed, default `null` | Reviewing Admin |
| `status` | `String`, enum `['pending', 'approved', 'rejected']` | Defaults to `'pending'` |
| `reviewComment` | `String`, max 1000 chars | Optional approval / rejection note |
| `requestedAt` | `Date`, immutable | Defaults to `Date.now` |
| `reviewedAt` | `Date`, default `null` | Stamped on finalization |
| `timestamps` | `createdAt`, `updatedAt` | Automatically managed |

---

## 10. API Endpoints

Base URL: `http://localhost:5000/api` (all protected routes require `Authorization: Bearer <token>`).

### Public & Authentication (`/api/auth`, `/api/health`)

| Method | Endpoint | Access | Description |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns service status, timestamp, and uptime |
| `POST` | `/api/auth/register` | Public | Registers a new `viewer` account (rejects non-viewer roles with `400`) |
| `POST` | `/api/auth/login` | Public | Validates credentials and returns JWT + user profile |
| `GET` | `/api/auth/me` | Authenticated | Returns the logged-in user's profile |

### Settings Register (`/api/settings`)

| Method | Endpoint | Allowed Roles | Query Parameters / Notes |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/settings` | Admin, Editor, Viewer | Optional `?category=...` and `?search=...` (name, key, description) |
| `GET` | `/api/settings/:id` | Admin, Editor, Viewer | Validates MongoDB ObjectId |
| `POST` | `/api/settings` | **Admin Only** | Registers a new setting with data-type validation |

### Change Requests & Approvals (`/api/changes`)

| Method | Endpoint | Allowed Roles | Notes |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/changes` | Admin, Editor | Optional `?status=pending\|approved\|rejected` |
| `GET` | `/api/changes/:id` | Admin, Editor | Validates ObjectId and returns populated change details |
| `POST` | `/api/changes` | Admin, Editor | Accepts `setting` (or `settingId`), `proposedValue`, `reason` (>= 5 chars) |
| `PATCH` | `/api/changes/:id/approve` | **Admin Only** | Approves pending request & updates `Setting.currentValue` |
| `PATCH` | `/api/changes/:id/reject` | **Admin Only** | Rejects pending request without altering `Setting.currentValue` |

### Audit History & Dashboard (`/api/history`, `/api/dashboard`)

| Method | Endpoint | Allowed Roles | Query Parameters / Notes |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/history` | Admin, Editor, Viewer | Optional `?status=approved\|rejected`, `?setting=<id>`, `?search=...` |
| `GET` | `/api/dashboard/stats` | Admin, Editor, Viewer | Returns `totalSettings`, `totalCategories`, `requests` breakdown, and `recentChanges` |

---

## 11. Project Folder Structure

```text
ConfigChangeLog/
├── .gitignore
├── README.md
├── set_atlas_uri.ps1                 # Masked PowerShell helper for setting backend MONGODB_URI
├── backend/
│   ├── .env.example                  # Backend environment variable template
│   ├── .gitignore
│   ├── package.json
│   ├── server.js                     # Express entry point + startup env checks
│   ├── test_atlas_connection.js      # MongoDB Atlas connection & DNS verification script
│   ├── verify_models.js              # 49 Mongoose schema & immutability tests
│   ├── test_api.js                   # 71 REST API end-to-end tests
│   ├── test_auth.js                  # 52 Authentication & RBAC integration tests
│   ├── verify_integration.js         # 71 full-stack workflow & consistency checks
│   ├── config/
│   │   └── db.js                     # Mongoose Atlas connection with DNS & masked logging
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── changesController.js
│   │   ├── dashboardController.js
│   │   ├── historyController.js
│   │   └── settingsController.js
│   ├── middleware/
│   │   ├── auth.js                   # protect (JWT) & authorize (...roles)
│   │   ├── errorHandler.js
│   │   └── validateObjectId.js
│   ├── models/
│   │   ├── index.js
│   │   ├── User.js
│   │   ├── Setting.js
│   │   └── ChangeRequest.js
│   ├── routes/
│   │   ├── index.js
│   │   ├── authRoutes.js
│   │   ├── changesRoutes.js
│   │   ├── dashboardRoutes.js
│   │   ├── historyRoutes.js
│   │   └── settingsRoutes.js
│   └── utils/
│       ├── generateToken.js
│       └── seedData.js               # Non-destructive, idempotent Atlas seeder
└── frontend/
    ├── .env.example                  # Frontend environment variable template
    ├── .gitignore
    ├── .oxlintrc.json
    ├── index.html
    ├── package.json
    ├── vercel.json                   # SPA rewrite rule for React Router on Vercel
    ├── vite.config.js
    └── src/
        ├── App.css
        ├── App.jsx
        ├── index.css
        ├── main.jsx
        ├── components/
        │   ├── ConfirmModal.jsx
        │   ├── DiffViewer.jsx
        │   ├── EmptyState.jsx
        │   ├── Layout.jsx
        │   ├── LoadingSpinner.jsx
        │   ├── Navbar.jsx
        │   ├── ProtectedRoute.jsx
        │   ├── Sidebar.jsx
        │   └── StatusBadge.jsx
        ├── context/
        │   ├── AuthContext.jsx
        │   └── ToastContext.jsx
        ├── pages/
        │   ├── ApprovalPanel.jsx
        │   ├── AuditHistory.jsx
        │   ├── ChangeRequests.jsx
        │   ├── Dashboard.jsx
        │   ├── Login.jsx
        │   ├── NotFound.jsx
        │   ├── Register.jsx
        │   └── SettingsRegister.jsx
        └── services/
            ├── api.js
            ├── authService.js
            ├── changesService.js
            ├── dashboardService.js
            ├── historyService.js
            └── settingsService.js
```

---

## 12. Installation and Setup Instructions (Windows PowerShell)

### Prerequisites

- **Node.js** (v18+ or v20+ recommended) and **npm**
- **Git**
- A **MongoDB Atlas** account, active cluster, database user, and Network Access IP entry (your current IP or `0.0.0.0/0` for development)

### Step 1: Clone the Repository

```powershell
git clone https://github.com/shrinidhirk0306-ui/ConfigChangeLog.git
cd ConfigChangeLog
```

### Step 2: Install Backend & Frontend Dependencies

```powershell
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ..\frontend
npm install
cd ..
```

### Step 3: Create Environment Files from Templates

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

1. Open `backend\.env` and replace `JWT_SECRET` with a strong random secret string.
2. Configure `MONGODB_URI` securely using the included PowerShell helper (which masks your input, validates the Atlas URI format, preserves all other `.env` keys, and never prints credentials):

```powershell
.\set_atlas_uri.ps1
```

*(Alternatively, paste your `mongodb+srv://...` connection string directly into `backend\.env`.)*

### Step 4: Verify MongoDB Atlas Connection

```powershell
cd backend
node test_atlas_connection.js
```

Expected output on success:
```text
SUCCESS: Connected to MongoDB Atlas host: <cluster-shard-host>
Database name: ConfigChangeLog
Ready state: 1 (1 = connected)
```

### Step 5: Seed Starter Data (Non-Destructive & Idempotent)

```powershell
cd backend
npm run seed
```

This creates the 3 starter RBAC accounts, 5 sample settings, and 3 sample change requests only if they do not already exist—never deleting or overwriting existing records.

---

## 13. Environment Variables

### Backend (`backend/.env` — Reference: [`backend/.env.example`](backend/.env.example))

| Variable | Description | Example Placeholder |
| :--- | :--- | :--- |
| `PORT` | Port for the Express API server | `5000` |
| `NODE_ENV` | Runtime environment (`development`, `test`, `production`) | `development` |
| `JWT_SECRET` | **Required** signing secret for JWT tokens (server throws on startup if missing) | `your_jwt_secret_key_change_in_production` |
| `JWT_EXPIRES_IN` | JWT expiration window | `7d` |
| `CORS_ORIGIN` | Comma-separated allowed frontend origins for CORS (`http://localhost:5173` is always enabled) | `http://localhost:5173,https://your-app.vercel.app` |
| `MONGODB_URI` | MongoDB Atlas connection string | `mongodb+srv://<username>:<password>@<cluster-name>.mongodb.net/configchange_log?retryWrites=true&w=majority` |

### Frontend (`frontend/.env` — Reference: [`frontend/.env.example`](frontend/.env.example))

| Variable | Description | Example Value |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Base URL of the Express REST API | `http://localhost:5000/api` |

---

## 14. How to Run the Application

Open two **Windows PowerShell** terminals in the `ConfigChangeLog` root folder:

### Terminal 1 — Start the Express Backend

```powershell
cd backend
npm run dev
```

*(Or `npm start` for production mode without `nodemon`.)*
- **Backend API Base URL**: `http://localhost:5000/api`
- **Health Endpoint**: `http://localhost:5000/api/health`

### Terminal 2 — Start the React + Vite Frontend

```powershell
cd frontend
npm run dev
```

- **Frontend Web URL**: `http://localhost:5173/`

Open **`http://localhost:5173/`** in your browser and sign in with one of the seeded demo accounts or register a new Viewer account.

---

## 15. Deployment Guide (MongoDB Atlas, Render & Vercel)

### Step 1: Configure MongoDB Atlas Network Access

Because Render services connect from dynamic cloud IP addresses:
1. Open [MongoDB Atlas](https://cloud.mongodb.com/) &rarr; **Security &rarr; Network Access**.
2. Click **+ ADD IP ADDRESS** &rarr; select **ALLOW ACCESS FROM ANYWHERE** (`0.0.0.0/0`).
3. Confirm and wait until the entry status becomes **Active**.

### Step 2: Deploy the Backend on Render

1. Go to [Render](https://render.com/) &rarr; **New + &rarr; Web Service** and connect the `ConfigChangeLog` GitHub repository.
2. Configure the service settings:
   - **Root Directory**: `backend`
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
3. Add these **Environment Variables** in Render (use your own secure production values):
   - `NODE_ENV` = `production`
   - `JWT_SECRET` = `<strong-random-production-secret>`
   - `JWT_EXPIRES_IN` = `7d`
   - `MONGODB_URI` = `<your-mongodb-atlas-connection-string>`
   - `CORS_ORIGIN` = `https://<your-vercel-domain>.vercel.app` *(update once Vercel gives your URL, then redeploy/save)*
4. Deploy and verify `https://<your-render-service>.onrender.com/api/health` returns `{"status":"ok",...}`.

### Step 3: Deploy the Frontend on Vercel

1. Go to [Vercel](https://vercel.com/) &rarr; **Add New... &rarr; Project** and import the `ConfigChangeLog` repository.
2. Configure the build settings:
   - **Root Directory**: `frontend`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **SPA Routing**: Handled automatically by [`frontend/vercel.json`](frontend/vercel.json) (`/(.*)` &rarr; `/index.html`).
3. Add the **Environment Variable** in Vercel:
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com/api`
4. Deploy Vercel, copy your live `https://<your-vercel-domain>.vercel.app` URL, and verify it is set in Render's `CORS_ORIGIN` variable.

---

## 16. Testing Results

All automated test suites, static checks, and live Atlas HTTP checks were executed and verified in this workspace:

### Automated Backend Test Suites (`cd backend; npm test`)

| Command | Scope | Database Engine | Result |
| :--- | :--- | :--- | :---: |
| `npm run test:models` | User, Setting, ChangeRequest validation & audit immutability | Unit / Mongoose | **49 / 49 Passed** |
| `npm run test:api` | Settings, Changes, Approvals, History, Dashboard, Error Handling | `mongodb-memory-server` | **71 / 71 Passed** |
| `npm run test:auth` | Registration, privilege-escalation blocks, Login, JWT middleware, RBAC | `mongodb-memory-server` | **52 / 52 Passed** |
| **`npm test` (Combined)** | **Full backend regression suite** | **`mongodb-memory-server`** | **172 / 172 Passed** |
| `npm run test:integration` | End-to-end persona flows & data consistency (`verify_integration.js`) | `mongodb-memory-server` | **71 / 71 Passed** |

### Live MongoDB Atlas & Frontend Checks

| Check | Command / Target | Result |
| :--- | :--- | :---: |
| **Atlas Connectivity** | `cd backend; node test_atlas_connection.js` | **PASS** (Connected to Atlas cluster, readyState `1`) |
| **Idempotent Seeding** | `cd backend; npm run seed` (executed twice) | **PASS** (3 users, 5 settings, 3 requests; 0 duplicates on re-run) |
| **Live Atlas HTTP Integration** | Live Express (`:5000`) + Atlas + Vite (`:5173`) across Register, Login, `/me`, CRUD, RBAC 403s, Approve/Reject, History, Stats | **23 / 23 Passed** |
| **Frontend Lint** | `cd frontend; npm run lint` (`oxlint`) | **PASS** (0 errors, 0 warnings across 28 files) |
| **Frontend Production Build** | `cd frontend; npm run build` (`vite build`) | **PASS** (0 errors; bundles HTML/CSS/JS to `frontend/dist`) |

> *(Note: Automated Chrome DevTools UI click-through could not attach in this environment because Chrome remote debugging was not enabled; full-stack HTTP API behavior, Vite compilation, and HTML/JSX serving were verified directly against the running servers.)*

---

## 17. Security Features

- **No Hardcoded JWT Secrets**: `generateToken.js`, `middleware/auth.js`, and `server.js` require `process.env.JWT_SECRET` and throw explicit errors if it is missing.
- **Password Hashing**: Passwords are salted and hashed with `bcryptjs` (10 rounds) before persistence; `User.toJSON()` and API queries exclude password hashes from responses.
- **Role Escalation Prevention**: `POST /api/auth/register` rejects attempts to self-assign `admin` or `editor` roles (`400 Bad Request`).
- **Server-Side RBAC Middleware**: `protect` validates JWT signature and expiry; `authorize(...allowedRoles)` enforces permissions at every route.
- **Audit Immutability**: Mongoose `pre('save')` hooks on `ChangeRequest` block post-finalization edits to `status`, `oldValue`, `proposedValue`, `reason`, `setting`, and `requestedBy`.
- **Credential Hygiene**: `.gitignore` excludes `.env`, `.env.*` (while keeping `.env.example`), `node_modules/`, and `dist/`; `db.js`, `seedData.js`, and `test_atlas_connection.js` mask credentials in logs; `set_atlas_uri.ps1` uses masked input and safe line replacement without exposing `$` characters or passwords.

---

## 18. Future Enhancements

- Admin user-management interface for controlled role promotions (`Viewer` <-> `Editor`).
- Pagination and server-side date-range filtering for large Audit History logs.
- Exportable audit reports (CSV / JSON) for compliance reviews.
- One-click rollback proposal generation directly from historical Audit History entries.
- Multi-environment namespace support (Development, Staging, Production registers).
- Automated end-to-end browser UI tests with Playwright or Cypress in CI.

---

## 19. Author and GitHub Repository

- **Author**: `shrinidhirk0306-ui`
- **GitHub Repository**: [https://github.com/shrinidhirk0306-ui/ConfigChangeLog](https://github.com/shrinidhirk0306-ui/ConfigChangeLog)
