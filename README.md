# LendDesk

LendDesk is a MERN equipment lending tracker for clubs, labs, and small offices. Each signed-in coordinator manages their own equipment inventory, records loans with due dates, tracks overdue returns in UTC, and prevents negative stock or duplicate returns under concurrent requests.

> **Live Demo:** `[Add deployed Render URL here]`
>
> **Demo Account (after running `npm run seed`):** `demo@lenddesk.app` / `DemoPass123!` (includes 5 sample items, 1 active loan, 1 returned loan, and 1 overdue loan)

## Features

- **Account authentication:** Register, log in, log out, and stay signed in via `httpOnly` JWT cookies.
- **Equipment management:** Add, edit, search (with regex-escaped queries), filter by category, paginate, and delete equipment with inline confirmation.
- **Atomic lending and returns:** Lend quantities against available stock with concurrency-safe updates, prevent deleting items with open loans, keep item name snapshots on past loans, and guard returns against double-submission.
- **Dashboard summary:** Live totals for equipment items, available vs. total units, units currently on loan, and UTC overdue loans with one-click quick returns.
- **Responsive UI & explicit states:** Mobile-friendly layout with loading, empty, and error states, accessible form labels, and field-level server validation messages.

## Technologies

- **Backend:** Node.js 22 (ES modules), Express 5, MongoDB with Mongoose 9, Zod 4, bcrypt, `jsonwebtoken`, `cookie-parser`, `helmet`, `express-rate-limit`
- **Frontend:** React 19, Vite 8, React Router 7, CSS Modules, native `fetch` wrapper (`credentials: 'include'`)
- **Testing & Tooling:** Vitest 5, Supertest, `mongodb-memory-server`, ESLint 9 (flat config), Prettier, `concurrently`, GitHub Actions

## Architecture

The repository uses npm workspaces (`server` and `client`) with a layered Express backend and a React SPA frontend:

```text
├── .github/workflows/ci.yml   # Lint, format check, API tests, client build on push/PR
├── render.yaml                # Render Blueprint for production web service
├── server/
│   ├── src/
│   │   ├── config/            # env.js (.env loader) and db.js (Mongoose connect/disconnect)
│   │   ├── models/            # User, Item, Loan schemas with owner-scoped indexes
│   │   ├── validators/        # Zod schemas for auth, items, and loans
│   │   ├── routes/            # Express route definitions (/api/health, /auth, /items, /loans, /stats)
│   │   ├── controllers/       # Request parsing, cookie handling, HTTP responses
│   │   ├── services/          # Business rules, atomic MongoDB updates, seeding
│   │   ├── middleware/        # requireAuth, rateLimiters, notFoundHandler, errorHandler
│   │   ├── utils/             # AppError, jwt, dates (UTC), objectId, regex escaping
│   │   ├── app.js             # Express 5 app setup and production client/dist static serving
│   │   ├── server.js          # Startup, DB connection, graceful shutdown
│   │   └── seed.js            # Idempotent demo seeder CLI entrypoint
│   └── tests/                 # Vitest + Supertest + mongodb-memory-server suites
└── client/
    ├── vite.config.js         # Dev proxy from /api -> http://localhost:5000
    └── src/
        ├── api/               # Fetch wrapper (client.js) and endpoint helpers
        ├── components/        # Layout, ProtectedRoute, PublicOnlyRoute
        ├── context/           # AuthContext and AuthProvider
        ├── hooks/             # useAuth
        └── pages/             # LoginPage, RegisterPage, DashboardPage, ItemsPage, LoansPage
```

### API Endpoints

| Endpoint                                                           | Purpose                                                                          |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| `GET /api/health`                                                  | Service and MongoDB connection health check                                      |
| `POST /api/auth/register`, `/login`, `/logout`; `GET /api/auth/me` | Account creation, cookie login/logout, current user                              |
| `GET`, `POST /api/items`; `PATCH`, `DELETE /api/items/:id`         | Owner-scoped equipment list (search, category, page), create, update, delete     |
| `GET`, `POST /api/loans`; `PATCH /api/loans/:id/return`            | Owner-scoped loans list (`status=active\|overdue\|returned`, page), lend, return |
| `GET /api/stats`                                                   | Owner-scoped dashboard counts and recent/overdue loan lists                      |

All errors go through `server/src/middleware/errorHandler.js` and return `{ "error": { "code", "message", "details" } }` using `400`, `401`, `404`, `409`, or `500` (with `429` for auth rate limits) without stack traces.

### Proven Race Condition Fix

In `server/src/services/loanService.js`, lending does not read-then-write `availableQty` in JavaScript. Instead, it performs one atomic `Item.findOneAndUpdate`:

```js
const updatedItem = await Item.findOneAndUpdate(
  { _id: itemId, owner: ownerId, availableQty: { $gte: quantity } },
  { $inc: { availableQty: -quantity } },
  { returnDocument: 'after' }
).lean();
```

If two requests race for the last unit (`Promise.all`), MongoDB serializes the document-level update: the first decrements `availableQty` from `1` to `0` and creates the loan (`201`), while the second fails the `availableQty >= quantity` predicate and receives `409 INSUFFICIENT_STOCK`. Returning a loan uses the same pattern on `returnedAt: null` so concurrent double-returns get `409 ALREADY_RETURNED` and stock is restored once. Both race conditions are verified in `server/tests/loans.test.js`.

### Decisions and Trade-offs

- **HttpOnly cookie login over `localStorage`:** JWTs are stored in an `httpOnly`, `sameSite=lax` (`secure` in production) cookie (`lenddesk_token`) instead of `localStorage` so JavaScript cannot read the token if XSS occurs. In development, Vite proxies `/api` to keep requests same-origin; in production, Express serves `client/dist`.
- **Atomic single-document updates over multi-document transactions:** Using conditional `findOneAndUpdate` (`availableQty >= quantity` on lend, `returnedAt: null` on return, and an aggregation pipeline guard `$subtract(totalQty, availableQty) <= nextTotal` on `PATCH /api/items/:id`) keeps stock invariants race-free without requiring a multi-document transaction or replica-set setup everywhere, paired with a compensating stock restore if `Loan.create` throws.
- **What was left out intentionally:** Role-based permissions, shared multi-user organizations, automated email/Slack overdue reminders, password reset flows, and borrower user accounts (borrowers are names/contacts recorded on a loan).

## Setup

### Prerequisites

- Node.js `>= 22.12` (tested with Node `v22.19.0`) and npm
- A running MongoDB instance (local MongoDB or MongoDB Atlas)

### Local Setup

1. Clone the repository and install dependencies from the root:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in your values:

   ```bash
   cp .env.example .env
   ```

   Environment variables:
   - `NODE_ENV` — `development` locally or `production` on Render
   - `PORT` — server port (defaults to `5000`)
   - `MONGODB_URI` — MongoDB connection string (Atlas or local)
   - `JWT_SECRET` — long random string for signing auth JWTs
   - `JWT_EXPIRES_IN` — JWT lifetime (default `7d`)
   - `SEED_DEMO_PASSWORD` _(optional)_ — overrides the default demo password (`DemoPass123!`) when running `npm run seed`

3. _(Optional)_ Seed the demo account and sample inventory/loans (safe to run repeatedly):

   ```bash
   npm run seed
   ```

## Run and Test Commands

```bash
# Run Express API (port 5000) and Vite client (port 5173) together
npm run dev

# Run backend API integration tests (Vitest + Supertest + mongodb-memory-server)
npm test

# Lint all server and client files
npm run lint

# Check and fix Prettier formatting
npm run format:check
npm run format

# Build production React bundle into client/dist
npm run build

# Run production server (serves API + client/dist)
npm start
```

### Deploying to Render with MongoDB Atlas

1. Create a free cluster in **MongoDB Atlas**, create a database user, allow network access (`0.0.0.0/0` for Render's dynamic IPs or Render's outbound IPs), and copy the connection string (`mongodb+srv://...`).
2. Push this repository to a **public GitHub repository** (never commit `.env` or secrets).
3. On **Render**, create a new **Web Service** (or connect the repo via `render.yaml`):
   - **Build Command:** `npm ci && npm run build`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
4. Set environment variables in the Render dashboard:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your MongoDB Atlas connection string>`
   - `JWT_SECRET=<generate a strong random secret>`
   - `JWT_EXPIRES_IN=7d`
5. After the first deploy is healthy, run `npm run seed` once against the Atlas database (locally with `MONGODB_URI` pointing to Atlas, or via Render Shell) so the demo account and overdue sample loan are available.

## Screenshots

- `[Screenshot placeholder: Login page]`
- `[Screenshot placeholder: Dashboard with overdue alert]`
- `[Screenshot placeholder: Items list, search, and edit]`
- `[Screenshot placeholder: Loans list and mobile view]`

## AI Development Experience

This repository was scaffolded and implemented phase-by-phase following `PLAN.md` using **Antigravity** (disclosed here per the project brief). Every endpoint, atomic concurrency rule, linter check, and production build was verified locally after edits. Your five **Code0** verification tasks should be recorded below as you run and verify them independently.

## The Code0 Tasks

### 1. Explain the planned architecture and challenge it

- **Task:** `[To be filled after running in Code0]`
- **Prompt:** `[Exact prompt sent to Code0]`
- **What Code0 produced:** `[Summary of output]`
- **What I checked:** `[Each layer's job verified in your own words]`
- **What I changed:** `[Edits made after checking]`
- **Outcome:** `[Final result + screenshot]`

### 2. Create the loan API

- **Task:** `[To be filled after running in Code0]`
- **Prompt:** `[Exact prompt sent to Code0]`
- **What Code0 produced:** `[Summary of output]`
- **What I checked:** `[Manual requests sent and database state inspected]`
- **What I changed:** `[Edits made after checking]`
- **Outcome:** `[Final result + screenshot]`

### 3. Build a reusable form or table component

- **Task:** `[To be filled after running in Code0]`
- **Prompt:** `[Exact prompt sent to Code0]`
- **What Code0 produced:** `[Summary of output]`
- **What I checked:** `[Keyboard navigation, empty state, and error state checked]`
- **What I changed:** `[Edits made after checking]`
- **Outcome:** `[Final result + screenshot]`

### 4. Debug a real bug you hit

- **Task:** `[To be filled after running in Code0]`
- **Prompt:** `[Exact prompt sent to Code0]`
- **What Code0 produced:** `[Summary of output]`
- **What I checked:** `[Reproduced before fix, confirmed after fix, added test]`
- **What I changed:** `[Edits made after checking]`
- **Outcome:** `[Final result + screenshot]`

### 5. Write tests for lending rules

- **Task:** `[To be filled after running in Code0]`
- **Prompt:** `[Exact prompt sent to Code0]`
- **What Code0 produced:** `[Summary of output]`
- **What I checked:** `[Broke a rule on purpose and confirmed test failed]`
- **What I changed:** `[Edits made after checking]`
- **Outcome:** `[Final result + screenshot]`

## Known Limitations

- Stock update and loan creation are not in one transaction, so a server crash between them can leave the count off. (Likewise, marking a loan returned and incrementing `availableQty` are sequential updates without a multi-document transaction.)
- Overdue is calculated in UTC (`YYYY-MM-DD`), not the user's local time zone.
- No roles, shared organisations, password reset, or automated reminders.
