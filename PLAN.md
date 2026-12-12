# LendDesk Master Plan

PROJECT: LendDesk - equipment lending tracker (MERN). This is a job assessment; I must be able to explain every line, so prefer simple, readable code over clever code.

## STACK

- Node.js (current LTS), Express 5, MongoDB with Mongoose, zod for validation
- React with Vite, React Router, plain CSS modules, fetch wrapper (no Redux)
- JavaScript (ES modules), ESLint + Prettier
- Tests: Vitest, Supertest, mongodb-memory-server
- Check current library docs before installing; don't use deprecated APIs.

## STRUCTURE

- `server/src/{config,models,routes,controllers,services,middleware,validators,utils}`, `app.js`, `server.js`; `server/tests`
- `client/src/{api,components,pages,context,hooks}`
- Routes map URLs, controllers handle req/res, services hold business rules, models define data.

## DATA

- `users`: `name`, `email` (unique, lowercase), `passwordHash`
- `items`: `owner`, `name`, `category`, `totalQty` (int >= 1), `availableQty`, `timestamps`
- `loans`: `owner`, `item`, `itemName`, `borrowerName`, `borrowerContact` (optional), `quantity` (int >= 1), `dueDate`, `returnedAt` (default null), `timestamps`
- Add indexes for the owner-based queries.

## API

- `POST /api/auth/register`, `/login`, `/logout`; `GET /api/auth/me`
- `GET /api/items?search=&category=&page=`; `POST /api/items`; `PATCH`, `DELETE /api/items/:id`
- `GET /api/loans?status=active|overdue|returned&page=`; `POST /api/loans`; `PATCH /api/loans/:id/return`
- `GET /api/stats`; `GET /api/health`

## RULES

- Every query is scoped to the logged-in owner; another user's record returns 404.
- `0 <= availableQty <= totalQty` always.
- Lending: one atomic `findOneAndUpdate` that decrements only if `availableQty >= quantity`; then create the loan; if creation fails, restore the stock. Not enough stock = 409.
- Return: atomic update filtered on `returnedAt: null`, so a second return gets 409; then restore stock.
- Editing `totalQty` adjusts `availableQty` atomically; it can't go below the quantity on loan (409).
- Can't delete an item with open loans (409).
- `dueDate` is `YYYY-MM-DD`, not in the past; overdue = not returned and due before today (UTC).

## SECURITY AND ERRORS

- bcrypt passwords; JWT in an httpOnly, sameSite=lax cookie (secure in production)
- helmet, rate limit on auth routes, JSON body size limit, escape search text before using it in a regex
- One central error handler. Shape: `{"error":{"code","message","details"}}`. Use 400, 401, 404, 409, 500; never leak stack traces.
- Secrets only in `.env`; commit `.env.example`.

## FRONTEND

- Pages: Login, Register, Dashboard, Items, Loans.
- Protected routes.
- Every data view has loading, empty and error states.
- Show server validation messages beside fields.
- Disable buttons while submitting.
- Confirm before delete.
- Works on a phone screen.
- Vite proxies `/api` in development; in production Express serves `client/dist`.

## WORKING RULES

- Work only on the phase I ask for. Show a short plan first.
- After each phase: run lint and tests, list the files changed, explain the key decisions in plain English, then stop.
- Small commits with conventional messages (`feat:`, `fix:`, `test:`, `docs:`).
- Never claim something works unless you ran it.

## PHASES

1. Read PLAN.md. Scaffold server and client, ESLint, Prettier, .gitignore, .env.example, DB connection, /api/health, central error handler and root scripts to run both.
2. Build authentication end to end: model, validation, cookie JWT, auth middleware, rate limit, Login and Register pages, protected routes. Add API tests.
3. Build item management end to end with search, category filter, pagination and owner scoping. Add API tests.
4. Build lending and returns following RULES exactly. Add tests for: lending more than available, two simultaneous loans for the last unit, returning twice, deleting an item on loan, reducing total below loaned.
5. Build the dashboard and polish the UI: loading, empty and error states, mobile layout, accessible form labels.
6. Act as a reviewer. Look for bugs, security gaps, unscoped queries, unhandled errors and dead code. List findings by severity and wait for my approval before fixing.
7. Write README.md from the code that actually exists. Leave placeholders for screenshots and my Code0 log; don't invent either.
8. Add seed script, GitHub Actions workflow for lint and tests, and Render + MongoDB Atlas deployment config.
