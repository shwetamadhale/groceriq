# GrocerIQ

[![CI](https://github.com/shwetamadhale/groceriq/actions/workflows/ci.yml/badge.svg)](https://github.com/shwetamadhale/groceriq/actions/workflows/ci.yml)

**Save money, save time, save food.**

GrocerIQ is a full-stack grocery management app. Track what is in your pantry and when it expires, get AI-generated meal ideas built from what you already own, turn them into one merged shopping list, and see where your money and your food go.

**[Try the live demo](https://groceriq-psi.vercel.app)**: no sign-up needed, just click **Try the live demo**.

> The API runs on free hosting. If nobody has visited for a while, the first request can take up to a minute while the server wakes up.

![Landing page](docs/screenshots/landing.png)

## Features

- **Pantry tracking** with quantity, unit, category, price and expiry date. Colour-coded expiry badges (fresh, expiring, expired), a "needs attention" banner, search, category filter, sorting and pagination.
- **Used / Wasted tracking.** Finishing or throwing away an item keeps a record, which powers the waste insights.
- **Onboarding** for cuisines, dietary tags, allergies, spice level, household size and monthly budget.
- **AI meal suggestions** that use expiring items first and respect diet, allergies and budget. Optional meal type and maximum extra spend.
- **Saved meals and shopping lists.** Missing ingredients from several meals are merged into one list (quantities are parsed and added together). Tick items off as you buy them, then move them into the pantry in one click.
- **Insights** with spend vs budget by month, spend by category and a 30-day waste rate. Every chart has an accessible table view.
- **One-click demo** that creates an isolated, pre-filled account.

| Pantry | Meals |
| --- | --- |
| ![Pantry](docs/screenshots/pantry.png) | ![Meals](docs/screenshots/meals.png) |

![Insights](docs/screenshots/insights.png)

## Tech stack

| Area | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, React Router, Recharts, plain CSS with design tokens |
| Backend | Node.js, Express 5, TypeScript, Zod |
| Database | PostgreSQL (Neon) with Prisma 6 migrations |
| Auth | JWT, bcrypt password hashing |
| AI | Google Gemini API (JSON mode), called through a small wrapper |
| Testing | Vitest, Supertest, React Testing Library |
| CI/CD | GitHub Actions (real Postgres service container), Vercel, Render |

## Architecture

```mermaid
flowchart LR
  Browser["React + TypeScript<br/>(Vercel)"] -->|"REST + JWT"| API["Express API<br/>(Render)"]
  API --> DB[("PostgreSQL<br/>(Neon)")]
  API -->|"prompt, JSON mode"| AI["Gemini API"]
```

The server is organised by feature (`modules/auth`, `modules/pantry`, `modules/meals`, and so on). Each module owns its routes and validation schemas. Shared pieces (env validation, error handling, the Gemini client) live in `config/`, `lib/` and `middleware/`.

## Design decisions

- **AI output is treated as untrusted.** Gemini is asked for JSON, the response is validated with Zod, and a malformed answer is retried once. The server, not the model, calculates meal costs, removes meals containing the user's allergens and enforces the spending limit. User-typed pantry data is passed to the prompt as labelled data to reduce prompt-injection risk.
- **Resilient AI client.** Temporary failures and timeouts are retried with exponential backoff, an optional fallback model can be configured, and errors are turned into clear messages instead of raw provider responses.
- **Authorization by construction.** Every query is scoped to the logged-in user. Another user's ids return 404, so the API never confirms that a record exists. This is covered by automated tests.
- **Soft state for waste insights.** Pantry items are `ACTIVE`, `USED` or `WASTED` instead of being deleted, so waste can be measured over time.
- **Atomic multi-step writes.** Moving bought items into the pantry and seeding a demo account each run inside a database transaction.
- **Money is stored as `Decimal`** and rounded on the server, so there is no floating-point drift.
- **Demo accounts with abuse protection.** Each demo is an isolated seeded user, deleted automatically after 24 hours. AI spending is limited per user, per IP and by a global daily cap, and creating demo accounts has its own stricter rate limit.
- **Validation and errors in one place.** Zod validates every request body and query, and a central error handler returns a consistent JSON shape. Environment variables are validated at startup, so a misconfigured server fails fast.
- **Accessibility.** Native `<dialog>` for modals, ARIA roles on chip and rating controls, expiry status shown as text as well as colour, table alternatives for charts, full keyboard support and reduced-motion support.
- **CI against real Postgres.** The pipeline applies the actual migrations to a fresh database, then runs type-checks, unit tests, API tests (with Gemini mocked) and component tests.

## API overview

All routes except `/api/health` and the `/api/auth/*` endpoints require `Authorization: Bearer <token>`.

| Method and path | Purpose |
| --- | --- |
| `POST /api/auth/register`, `/login`, `/demo` | Create an account, log in, or start a demo |
| `GET /api/auth/me` | Current user |
| `GET, POST /api/pantry` | List (search, filter, sort, paginate) and add items |
| `GET /api/pantry/expiring` | Items that are expired or expiring soon |
| `PATCH, DELETE /api/pantry/:id` | Edit or delete an item |
| `POST /api/pantry/:id/consume` | Mark an item as used or wasted |
| `GET, PUT /api/preferences` and `/api/budget` | Taste, diet, allergies and monthly budget |
| `POST /api/meals/suggest` | AI meal suggestions |
| `GET, POST, DELETE /api/saved-meals` | Saved meals |
| `GET, DELETE /api/shopping-lists` | Shopping lists |
| `POST /api/shopping-lists/from-meals` | Build one merged list from saved meals |
| `PATCH /api/shopping-lists/items/:itemId` | Tick an item |
| `POST /api/shopping-lists/:id/receive` | Move ticked items into the pantry |
| `GET /api/insights` | Spending, budget and waste summary |
| `GET /api/health` | Health check (also checks the database) |

## Project structure

```
groceriq/
├── groceriq-app/
│   ├── client/              React + TypeScript (Vite)
│   │   └── src/             api/, auth/, components/, hooks/, lib/, pages/
│   └── server/              Express + Prisma API
│       ├── prisma/          schema.prisma and migrations
│       ├── src/             config/, lib/, middleware/, modules/<feature>/
│       └── tests/           unit and API tests
├── legacy/                  the original prototype this project grew from
└── .github/workflows/       CI pipeline
```

## Getting started

**Prerequisites:** Node.js 22 or newer, a PostgreSQL database (a free [Neon](https://neon.tech) project works well), and optionally a Gemini API key from [Google AI Studio](https://aistudio.google.com) for the AI features.

```bash
git clone https://github.com/shwetamadhale/groceriq.git
cd groceriq/groceriq-app

# API
cd server
cp .env.example .env        # then fill in the values
npm install
npx prisma migrate dev
npm run dev                 # http://localhost:4000

# Frontend (in a second terminal)
cd ../client
cp .env.example .env
npm install
npm run dev                 # http://localhost:5173
```

### Environment variables

Server (`server/.env`):

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret used to sign tokens (at least 16 characters) |
| `CLIENT_URL` | Allowed frontend origin for CORS, without a trailing slash |
| `GEMINI_API_KEY` | Gemini API key (AI features are disabled without it) |
| `GEMINI_MODEL` | Model name, configurable because model availability changes |
| `GEMINI_FALLBACK_MODEL` | Optional second model to try if the first fails |
| `AI_DAILY_CAP` | Maximum AI requests per day across all users (default 200) |

Client (`client/.env`): `VITE_API_URL`, the API's base URL (without `/api`).

### Tests

```bash
# server
npm run typecheck
npm test

# client
npm run lint
npm test
npm run build
```

The server tests run against the database in `DATABASE_URL`. They create their own users (emails ending in `@test.groceriq.local`), remove them afterwards, and mock the Gemini client so no AI quota is used. Use a development database, not one holding data you care about.

## Deployment

| Part | Host | Notes |
| --- | --- | --- |
| Frontend | Vercel | Root directory `groceriq-app/client`, env var `VITE_API_URL`, SPA rewrite in `vercel.json` |
| API | Render (free web service) | Root directory `groceriq-app/server`, build command applies Prisma migrations, health check `/api/health` |
| Database | Neon | Free Postgres |

Gemini decides whether to accept a request from the IP address of the server that sends it, and some hosting regions are rejected. The API is deployed in Render's Oregon region for that reason.

## Limitations and trade-offs

- Free hosting means a cold start of up to about a minute after a quiet period.
- The login token is kept in `localStorage`, which is simple but exposed to XSS. An `httpOnly` cookie with CSRF protection would be the next step.
- Meal suggestions and prices are AI estimates. The allergen check is a best-effort text match, not medical advice, so always read labels.
- Months for budgets and insights are calculated in UTC, and amounts are currency-agnostic.

## Roadmap

- Receipt scanning with a vision model to add items in bulk
- Cookie-based sessions
- Pantry quantity tracking when meals are cooked