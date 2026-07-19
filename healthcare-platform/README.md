# MediVault — Cloud-Based Healthcare Data Platform (Starter)

A simple, working base for a healthcare data platform: a REST API (Node.js/Express)
for managing patients and medical records, JWT-based authentication with role
permissions (admin / doctor / nurse), an audit log, and a small web dashboard.

This is a **local-run starter**. It's built so the pieces that matter for a real
cloud deployment — auth, roles, a data layer, an API contract — are already in
place, and swapping in actual cloud services is a matter of configuration, not
a rewrite.

## Features

- **Auth**: register/login, passwords hashed with bcrypt, JWT sessions
- **Roles**: `admin`, `doctor`, `nurse` — some actions (e.g. deleting a patient)
  are admin-only
- **Patients**: create, list, view, update, delete
- **Medical records**: add visit records (diagnosis, prescription, notes) to a patient
- **Audit log**: every login and every create/update/delete is recorded with a
  user id and timestamp — a standard requirement for healthcare data (HIPAA-style
  accountability)
- **Security basics**: `helmet` for HTTP headers, rate limiting on the API,
  CORS configured, secrets pulled from environment variables
- **Simple dashboard UI**: plain HTML/CSS/JS, no build step required

## Project structure

```
healthcare-platform/
├── server.js              # Express app entry point
├── db/
│   └── database.js        # SQLite schema + connection (swap for cloud DB later)
├── routes/
│   ├── auth.js             # /api/auth/register, /api/auth/login
│   └── patients.js         # /api/patients ... CRUD + medical records
├── middleware/
│   ├── auth.js              # JWT verification + role checks
│   └── audit.js             # writes to the audit_log table
├── public/                 # static frontend (index.html, style.css, app.js)
├── package.json
└── .env.example
```

## Running it locally

```bash
npm install
cp .env.example .env     # edit JWT_SECRET at minimum
npm start
```

Then open `http://localhost:3000` in a browser. Register an account, sign in,
and start adding patients.

## API overview

| Method | Endpoint                       | Auth required | Notes                          |
|--------|---------------------------------|----------------|---------------------------------|
| POST   | `/api/auth/register`            | No             | Creates a user                  |
| POST   | `/api/auth/login`               | No             | Returns a JWT                   |
| GET    | `/api/patients`                 | Yes            | List all patients               |
| POST   | `/api/patients`                 | Yes            | Create a patient                |
| GET    | `/api/patients/:id`             | Yes            | Patient + their medical records |
| PUT    | `/api/patients/:id`              | Yes            | Update patient fields            |
| DELETE | `/api/patients/:id`              | Yes (admin)     | Delete a patient                 |
| POST   | `/api/patients/:id/records`      | Yes             | Add a medical record/visit       |
| GET    | `/api/health`                   | No              | Health check for uptime monitors |

Send the JWT from login as `Authorization: Bearer <token>` on every
authenticated request.

## Taking this to an actual cloud deployment

This starter uses SQLite and runs on one machine so it's easy to try out. To
make it a genuinely "cloud-based" platform, the typical next steps are:

1. **Managed database**: replace `db/database.js` with a connection to a
   managed relational database — AWS RDS (Postgres/MySQL), Azure SQL Database,
   or GCP Cloud SQL. Because every route talks to the `db` object rather than
   raw SQLite calls, only this one file needs to change (plus swapping
   `better-sqlite3` for a driver like `pg`).
2. **Secrets management**: move `JWT_SECRET` and DB credentials out of `.env`
   and into AWS Secrets Manager, Azure Key Vault, or GCP Secret Manager.
3. **Compute**: containerize with Docker and deploy to a managed container
   service (AWS ECS/Fargate, Azure Container Apps, GCP Cloud Run), or deploy
   as-is to a PaaS (Render, Railway, Elastic Beanstalk).
4. **Storage for files**: if you later add file uploads (scans, lab reports),
   store them in object storage (S3, Azure Blob, GCS) rather than the local disk.
5. **Compliance**: for real patient data (PHI), you'll need a HIPAA-eligible
   cloud setup — encryption at rest and in transit (already partly covered by
   HTTPS + a managed DB's default encryption), a signed Business Associate
   Agreement (BAA) with your cloud provider, tighter audit logging, and
   role-based access reviews. This starter's `audit_log` table is a first step,
   not a complete compliance solution.
6. **Load balancing / scaling**: put the API behind a load balancer with
   multiple instances, and use the `/api/health` endpoint for health checks.

## Notes on data used here

Nothing in this project is connected to real patient data — it's a schema and
API you fill in yourself, meant as a foundation to build on rather than a
finished product.
