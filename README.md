# Blast Radius

**Repository analysis and change-impact assessment for JavaScript/TypeScript projects, built on the MERN stack.**

| | |
|---|---|
| Live application | https://blast-radius-sigma-seven.vercel.app |
| Backend health check | https://blast-radius-neyc.onrender.com/api/v1/health |
| Source code | https://github.com/Pratik1030/Blast_Radius |

---

## 1. Overview

In a system made of several services, a developer often cannot tell what depends on the thing they are about to change. Hand-written dependency documentation goes stale, and breaking changes surface late.

Blast Radius takes a public GitHub repository, statically analyzes it **without executing its code**, builds a service dependency graph, and reports which services are directly or transitively affected when a given service changes, with a heuristic risk score for each.

## 2. Objectives and Key Capabilities

- Discover services from Docker Compose and a conventional `server/` application.
- Detect Express route declarations, literal HTTP calls and Mongoose connections.
- Traverse the graph in reverse to find affected services, safely handling cycles.
- Score and classify the risk of each affected service.
- Keep each organization's data isolated.

## 3. Features

| Area | Implemented |
|---|---|
| Accounts | Organization and owner registration, login, JWT-protected API, suspended-organization blocking |
| Repositories | Register GitHub repositories, paginated list and detail |
| Scans | Queued jobs, background worker, progress and failure reporting, optional branch/tag ref |
| Analysis | Service, route, HTTP-call and database-connection detection; test-file presence per service |
| Impact | Precomputed report for every discovered service, with depth, path and risk |
| UI | Login, registration, dashboard, repositories, job progress, impact table and dependency path graph |

## 4. Technology Stack

| Layer | Technology (major versions from `package.json`) |
|---|---|
| Frontend | React 19, Vite 8, React Router 7, TanStack Query 5, Axios, `@xyflow/react`, Dagre, Lucide, plain CSS |
| Backend | Node.js (ES modules), Express 5, Helmet, CORS, dotenv |
| Database | MongoDB (7.0 in Docker Compose), Mongoose 9 |
| Security | jsonwebtoken, bcryptjs, Zod 4 |
| Analysis | `@babel/parser` and `@babel/traverse` 8, `yaml`, `tar` |
| Testing and tooling | `node:test`, `node:assert/strict`, ESLint (client), Nodemon |

## 5. System Architecture

The backend is a single Express process. The ingestion worker runs **inside that process** and uses the MongoDB `jobs` collection as its queue. There is no Redis, message broker or separate analysis service.

| Module | Location |
|---|---|
| Routes and controllers | `server/src/routes`, `server/src/controllers` |
| Authentication, validation, errors | `server/src/middleware`, `server/src/validators` |
| Business services | `server/src/services/{auth,repo,job}` |
| Archive download and extraction | `server/src/services/ingestion` |
| Analyzers, graph, impact, risk | `server/src/services/analysis` |
| Background worker | `server/src/workers/jobWorker.js` |

All API responses use the envelope `{ success, data, error }`.

## 6. Architecture Diagram

```mermaid
flowchart TB
    UI["React + Vite SPA"]
    GH["GitHub archive service<br/>(codeload.github.com)"]

    subgraph API["Express process"]
        AUTH["Auth routes and JWT middleware"]
        ROUTES["Repository and job routes"]
        WORKER["In-process job worker"]
        INGEST["Download and safe extraction"]
        ANALYZE["Static analyzers<br/>Compose, routes, HTTP, database, tests"]
        GRAPH["Graph builder"]
        IMPACT["Impact analyzer (reverse BFS)<br/>and risk scorer"]
        PERSIST["Graph persistence"]
    end

    DB[("MongoDB")]

    UI -->|register / login| AUTH
    AUTH -->|JWT| UI
    UI -->|Bearer token| ROUTES
    ROUTES -->|JWT verification| AUTH
    AUTH <--> DB
    ROUTES -->|create repo / queued job| DB
    DB -->|claim queued job| WORKER
    WORKER --> INGEST
    INGEST <-->|tar.gz| GH
    INGEST --> ANALYZE --> GRAPH --> IMPACT --> PERSIST
    PERSIST -->|services, endpoints, edges| DB
    WORKER -->|progress, status, impactAnalysis| DB
    UI -->|poll job| ROUTES
    ROUTES -->|job with impact results| UI
```

## 7. Repository Analysis Workflow

1. **Register the repository.** The API accepts `https://github.com/<owner>/<repo>` URLs and checks that `owner` and `name` match the URL.
2. **Create a scan job** of type `ingestion`, stored as `queued`.
3. **Claim.** The worker polls every 3 seconds and claims the oldest queued job with an atomic `findOneAndUpdate`.
4. **Download.** The `tar.gz` archive for the requested ref (or default branch) is fetched without credentials.
5. **Extract safely.** 100 MB compressed-size limit, 120-second timeout; absolute paths, `..` segments, paths containing `:`, symbolic links and hard links are rejected.
6. **Analyze.** `.js`, `.jsx`, `.mjs`, `.cjs`, `.ts` and `.tsx` files are parsed. `node_modules`, `.git`, `dist`, `build`, `coverage` and `vendor` are skipped.
7. **Build the graph, score impact, persist, complete.** The client polls the job every 2.5 seconds.
8. **Clean up.** Temporary files are removed whether the job succeeds or fails. A failed job stores its error message.

Progress values are 10, 25, 50, 70 and 100.

### What the analyzers detect

| Analyzer | Detects |
|---|---|
| Compose | `compose.yaml/.yml` or `docker-compose.yaml/.yml` at the repository root; services and `depends_on` |
| Application fallback | A backend named `application` when `server/package.json` and `server/src/server.js` exist |
| Routes | Member calls such as `app.get("/x")`, `router.post("/x")`, `route("/x").get()` with static paths |
| HTTP | `fetch()` and `axios.get/post/put/patch/delete()` with static URLs |
| Database | `mongoose.connect()` |
| Tests | `*.test.*`, `*.spec.*` and `__tests__/` files, mapped to services |

HTTP calls become edges only when the URL host matches a discovered service name. Unresolved dependencies and per-file parse errors are counted in server logs; they are **not** stored or shown in the UI.

## 8. Authentication and Multi-Tenancy

- Registration creates a `Tenant` and its `owner` `User` in one MongoDB transaction, so **MongoDB must run as a replica set**.
- Emails are normalized to lowercase and uniquely indexed. A duplicate returns HTTP 409, including when a concurrent registration hits the unique index.
- Organization slugs are generated with a random suffix.
- Passwords are hashed with bcryptjs (cost 12). `passwordHash` is excluded from queries by default.
- JWTs expire after `1d` unless configured otherwise. On every protected request the user and tenant are reloaded from MongoDB, so tenant ID and role come from the database, not the token or client input.
- A suspended or missing organization receives HTTP 403.
- Repository, job and graph records carry a `tenantId`, and API queries filter on it. Another tenant's repository or job returns 404.

The `User` model defines `owner`, `admin` and `member` roles. **Role-based permissions are not enforced**, and there is no API to invite further users.

The SPA stores the JWT in `localStorage`.

## 9. Impact Analysis and Risk Scoring

Edges point **consumer → provider**. To find what a change affects, the analyzer runs a breadth-first search over the reversed edges. A visited set prevents cycles and duplicates; each result records its depth and path.

```
score = min(fanIn / 5, 1) × 40
      + min(depth / 5, 1) × 20
      + (critical ? 20 : 0)
      + (service has tests ? 0 : 20)
```

| Factor | Meaning |
|---|---|
| `fanIn` | Number of edges pointing to the affected service |
| `depth` | Hops from the changed service; in this formula, **deeper scores higher** |
| `critical` | Always `false` in the current pipeline, so the practical maximum is 80 |
| has tests | True if at least one test file belongs to the service; this is not code coverage |

| Score | Level |
|---|---|
| 0–29 | low |
| 30–49 | medium |
| 50–69 | high |
| 70–100 | critical |

This is a heuristic for prioritizing review, not a calibrated probability of breakage.

## 10. Project Structure

```
Blast_Radius/
├── client/
│   ├── src/
│   │   ├── api/            # Axios client and API calls
│   │   ├── components/     # impact, layout, repos, ui
│   │   ├── context/        # Authentication state
│   │   ├── hooks/          # TanStack Query hooks
│   │   ├── pages/
│   │   ├── styles/
│   │   └── utils/
│   └── vite.config.js      # Proxies /api to localhost:5000
├── server/
│   ├── src/
│   │   ├── config/  controllers/  middleware/  models/
│   │   ├── routes/  services/     validators/  workers/
│   │   ├── tests/          # Analysis pipeline test
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/              # Auth and integration tests
│   └── .env.example
├── tests/main/             # Stray test copies, not part of the suite
└── docker-compose.yml      # MongoDB only
```

## 11. Prerequisites

- Node.js **22.18+ (22.x) or 24.11+**, required by Babel 8
- npm
- Docker (for the bundled MongoDB), or any MongoDB replica set such as Atlas
- Outbound access to `codeload.github.com`

## 12. Installation

```bash
git clone https://github.com/Pratik1030/Blast_Radius.git
cd Blast_Radius

docker compose up -d

# First run only: initialise the replica set
docker exec blast-radius-mongodb mongosh --eval \
  'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'

cd server && npm ci
cd ../client && npm ci
```

## 13. Environment Variables

Create `server/.env`:

```dotenv
MONGODB_URI=mongodb://localhost:27017/blast-radius?replicaSet=rs0
JWT_SECRET=your_secure_secret
JWT_EXPIRES_IN=1d
CLIENT_URL=http://localhost:5173
PORT=5000
```

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `MONGODB_URI` | Yes | none | MongoDB connection string |
| `JWT_SECRET` | Yes, for authentication | none | Signs and verifies tokens |
| `JWT_EXPIRES_IN` | No | `1d` | Token lifetime |
| `CLIENT_URL` | No | `http://localhost:5173` | Allowed CORS origin |
| `PORT` | No | `5000` | API port |

`server/.env.example` does not currently list `JWT_SECRET` or `JWT_EXPIRES_IN`.

Frontend (optional, `client/.env`):

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `/api/v1` | API base URL; set to the full backend URL, including `/api/v1`, when hosted separately |

## Credentials for live Demonstration Link 
Email address : pratikpawaskar30@gmail.com
Password : Pratik@1030

## 14. Running Locally

```bash
# Terminal 1
cd server && npm run dev      # or: npm start

# Terminal 2
cd client && npm run dev
```

Open http://localhost:5173. Check the API at http://localhost:5000/api/v1/health. If you change `PORT`, update the proxy target in `client/vite.config.js` or set `VITE_API_BASE_URL`.

Production frontend build: `cd client && npm run build`.

## 15. API Overview

Base path: `/api/v1`. Protected routes need `Authorization: Bearer <token>`.

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | No | Process health (does not check MongoDB) |
| POST | `/auth/register` | No | Body: `name`, `email`, `password`, `organizationName` |
| POST | `/auth/login` | No | Body: `email`, `password` |
| GET | `/auth/me` | Yes | Current user ID, tenant ID and role |
| POST | `/repos` | Yes | Body: `owner`, `name`, `cloneUrl`; optional `defaultBranch`, `visibility` |
| GET | `/repos` | Yes | List; `page`, `limit` (default 20, max 100) |
| GET | `/repos/:id` | Yes | Repository detail |
| POST | `/repos/:repoId/jobs` | Yes | Body: `type`; optional `ref`, `commitSha` |
| GET | `/repos/:repoId/jobs` | Yes | List; `page`, `limit` (default 10, max 100) |
| GET | `/jobs/:id` | Yes | Status, progress and `impactAnalysis` |

Passwords must be 8–15 characters. Use `type: "ingestion"` for scans: `analysis` is accepted but no worker processes it. `commitSha` is stored but does not select what is downloaded. There are no endpoints that read the persisted services, endpoints or edges directly.

## 16. Testing

```bash
cd server
npm test        # node --test
```

| File | Coverage |
|---|---|
| `src/middleware/validateRequest.test.js` | Parsed-body replacement, 400 errors, nested field paths |
| `tests/services/auth/authService.test.js` | Registration, hashing, JWT claims, duplicates, transaction failures, login errors (database calls mocked) |
| `tests/middleware/authMiddleware.test.js` | Missing, invalid and expired tokens; suspended tenant; database-sourced tenant and role |
| `tests/integration/authMongo.integration.test.js` | Register and login against real MongoDB; skipped without `MONGODB_URI` |
| `src/tests/analysisPipeline.test.js` | Analyzers, graph, traversal, cycle safety, risk scoring |

### Current status: one known failure

Latest reported full run with MongoDB configured: **23 tests, 22 passed, 1 failed.**

A re-run on 21 December 2026 without `MONGODB_URI` gave **21 passed, 1 failed, 1 skipped**.

The failure is **"Phase 3: complete repository analysis and impact pipeline"**: expected `"medium"`, received `"high"`.

The input is `fanIn: 4, depth: 1, hasTests: false`. The formula gives 32 + 4 + 20 = **56**, which is in the `high` band (50–69). The implementation follows the formula above; the test expectation disagrees with it. The intended classification must be decided before either is changed. Because the assertion stops the test, the checks after it (combined impact and risk, invalid input) do not currently run.

There are no automated tests for the frontend, repository/job APIs, cross-tenant access to them, the worker, archive extraction or graph persistence.

`tests/main/analysisPipeline.test.js` is a modified copy (`hasTests: true`) with import paths that do not resolve from that folder. It is not evidence of a passing suite.

## 17. Screenshots and Demonstration

[Live demo](https://blast-radius-sigma-seven.vercel.app) · [API health](https://blast-radius-neyc.onrender.com/api/v1/health)

## Screenshots

### 1. Authentication
![Authentication](docs/screenshots/01-authentication.png)

### 2. Repository Submission
![Repository Submission](docs/screenshots/02-repository-submission.png)

### 3. Scan Progress
![Scan Progress](docs/screenshots/03-scan-progress.png)

### 4. Dependency Path Graph
![Dependency Graph](docs/screenshots/05-dependency-graph.png)

### 5. Repo History
![Risk Assessment](docs/screenshots/06-Repo_History.png)


## 18. AI-Assisted Development: Code0

The activities below come from the author's development records. Code0 logs are not stored in this repository, so they cannot be independently confirmed from it. "Verification" means what the current code and tests show.

Use the following link for detailed documentation : https://drive.google.com/drive/folders/1Tg83I1de2MjbilXiS4bXerykvmhsd054?huid=PFX6qpSGArp2x9WU0maspA

### Activity 1: Architecture review

- **Code0 assistance:** reviewed the initial MERN architecture; identified missing modules and entry points; recommended separating ingestion, parsing, graph construction and impact analysis; flagged tenant isolation as a security requirement; discussed background processing, dependencies and sequencing. The review modified no files.
- **Engineering decisions:** use an in-process, MongoDB-backed worker instead of Redis and BullMQ; ingest public repository archives first; never execute downloaded code.
- **Verification:** the module separation, worker and archive-based ingestion are present, and no code path executes repository files.

### Activity 2: Request validation middleware

- **Code0 assistance:** reusable Express middleware using Zod `safeParse()`, replacing the request body with normalized data and returning structured HTTP 400 errors. Code0 also helped identify an error-handling contract issue with the central Express error handler.
- **Verification:** three `node:test` unit tests cover valid input, invalid input, and missing/nested fields; all pass.

### Activity 3: Authentication implementation and testing

- **Code0 assistance:** tenant-owner registration, the MongoDB transaction, bcrypt login, JWT middleware, protected access, tenant status checks, database-sourced tenant and role, error handling and automated tests.
- **Verification:** the behaviour is present in `authService.js` and `authMiddleware.js`, and the unit and middleware tests pass. An earlier authentication report recorded 22 passing tests; that is historical, not the current full-suite result.

### Activity 4: Tenant and user security design review

- **Scope:** design review and recommendations on schemas, email and slug normalization, unique indexes, password-hash protection, tenant isolation, multi-user organizations, atomic registration and concurrent-registration edge cases.
- **Note:** this is recorded as advice, not as code written by Code0. Multi-user support exists in the schema only.

### Other AI tools

**Antigravity** was also used during frontend development. Frontend work is therefore not attributed solely to Code0.

## 19. Known Limitations

**Correctness**

- A service pair linked by both Compose `depends_on` and an HTTP or database edge produces two edges, but the `Edge` unique index ignores `type`. By code inspection, persistence would fail with a duplicate-key error.
- Client-side calls such as `axios.get("/users")` are also recorded as server endpoints.
- Route paths omit router mount prefixes (`/register`, not `/api/v1/auth/register`).
- Declaring the same method and path twice in one file would violate the endpoint unique index.

**Analysis scope**

- Only public GitHub repositories and JavaScript/TypeScript source.
- Dynamic URLs, relative URLs, custom Axios instances and `localhost` hosts do not create edges.
- Database detection covers Mongoose only.
- Impact is per service, not per endpoint or changed file.
- Endpoint-level test coverage is not measured.

**Operations and security**

- A job left `running` after a crash is not recovered; failed jobs are not retried.
- Graph replacement is not transactional.
- The size limit applies to the compressed archive, not the extracted size or file count.
- No rate limiting.

## 20. Future Improvements

1. Fix edge uniqueness and resolve the failing risk test.
2. Separate client API calls from server routes and resolve mount prefixes.
3. Persist and display unresolved dependencies.
4. Add stale-job recovery, extraction limits and rate limiting.
5. Enforce roles and add member invitations.
6. Add endpoint-level and changed-file impact analysis.
7. Provide hashed API keys and a CI pull-request check.
8. Add frontend, API and worker tests with a CI workflow.

## 21. Author

**Pratik Pawaskar**
B.E. Information Technology, Datta Meghe College of Engineering
[GitHub](https://github.com/Pratik1030) · [LinkedIn](www.linkedin.com/in/pratik-pawaskar-8b8737219)