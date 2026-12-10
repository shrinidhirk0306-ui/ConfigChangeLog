# ConfigChange Log - Application Settings Change Tracker

A full-stack MERN application that provides a controlled settings register with proposed changes, approval workflows, and an immutable audit history.

---

## Seeded Demo Accounts (Local Development)

When initialized with `npm run seed` (in `backend/`), three sample accounts are seeded for testing role-based access control:

| Role | Email Address | Password | Permissions Summary |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@configchange.com` | `password123` | Full access: View & create settings, propose changes, approve/reject changes, view history & dashboard. |
| **Editor** | `editor@configchange.com` | `password123` | Propose changes, view settings, view change requests & history, view dashboard. Cannot create settings or approve/reject changes. |
| **Viewer** | `viewer@configchange.com` | `password123` | Read-only access: View settings, view history, view dashboard. Cannot propose changes, create settings, or approve/reject changes. |

> [!NOTE]
> All public self-registrations (`POST /api/auth/register`) strictly default to the **Viewer** role. Attempts to self-assign `admin` or `editor` roles are rejected with `400 Bad Request`.

---

## Security & Secrets Management

- **Environment Isolation**: All secrets are stored in `.env` files which are excluded from version control via `.gitignore`.
- **Secret Templates**: Safe placeholder templates are provided in `.env.example` (`backend/.env.example` and `frontend/.env.example`).
- **Password Protection**: Passwords are never stored in plain-text and are hashed with 10 salt rounds via `bcryptjs`.
- **JWT Protection**: Tokens are signed using `JWT_SECRET` and expire after `JWT_EXPIRES_IN` (default: `7d`).
- **Audit Immutability**: Mongoose pre-save hooks lock `status`, `oldValue`, `proposedValue`, `reason`, `setting`, and timestamps against tampering once finalized.

---

## Role-Based Access Control (RBAC) Matrix

| Endpoint | Method | Admin | Editor | Viewer | Action |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `/api/auth/register` | `POST` |  |  |  | Self-registration (strictly creates `viewer`) |
| `/api/auth/login` | `POST` |  |  |  | Authenticate & issue JWT |
| `/api/auth/me` | `GET` |  |  |  | Current user profile |
| `/api/settings` | `GET` |  |  |  | View all settings (with search/filter) |
| `/api/settings/:id` | `GET` |  |  |  | View single setting |
| `/api/settings` | `POST` |  | ❌ | ❌ | **Admin Only**: Register new setting |
| `/api/changes` | `GET` |  |  | ❌ | View change requests |
| `/api/changes/:id` | `GET` |  |  | ❌ | View single change request |
| `/api/changes` | `POST` |  |  | ❌ | **Admin & Editor**: Propose change |
| `/api/changes/:id/approve` | `PATCH` |  | ❌ | ❌ | **Admin Only**: Approve change |
| `/api/changes/:id/reject` | `PATCH` |  | ❌ | ❌ | **Admin Only**: Reject change |
| `/api/history` | `GET` |  |  |  | Complete audit trail |
| `/api/dashboard/stats` | `GET` |  |  |  | Dashboard overview stats |
| `/api/health` | `GET` |  |  |  | Public health check |

---

## Running the Automated Test Suites

The backend includes 172 automated assertions across models, REST endpoints, and authentication security:

```bash
cd backend
npm run test:models   # Runs 49 schema & validation tests
npm run test:api      # Runs 71 REST API endpoint integration tests
npm run test:auth     # Runs 52 Authentication & RBAC security tests
npm test              # Runs all 172 tests sequentially
```

