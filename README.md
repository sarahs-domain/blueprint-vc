# Blueprint

**Interactive 2D interior space planner.** Final project for the Vibe Coding course (Information Systems), by Sarah Abu Salah and Rahaf Tannous.

**Live:** https://blueprint-vc-liart.vercel.app

Blueprint lets you draw a rectangular room to real-world size, place furniture on a top-down plan, and see straight away what doesn't fit. You can move, rotate and resize furniture; mark doors and windows; save, duplicate and compare layouts; and ask an AI for suggestions on how to use the space better.

- **Who it's for:** people planning a living space, home office or office who don't have interior-design training. Many planning tools assume that expertise; Blueprint shows overlaps, furniture outside the walls, blocked doors and free floor area in plain language.
- **Requirements:** [`SPEC.md`](SPEC.md) (the source of truth).
- **How we built it:** [`docs/PLAN.md`](docs/PLAN.md) (plan), [`DECISIONS.md`](DECISIONS.md) (dated decisions), [`AI-DISCLOSURE.md`](AI-DISCLOSURE.md) (how AI was used).

## Contents

- [Features](#features)
- [Architecture](#architecture)
- [Data model (ERD)](#data-model-erd)
- [Run it locally](#run-it-locally)
- [Environment variables](#environment-variables)
- [Tests](#tests)
- [AI recommendations (Gemini)](#ai-recommendations-gemini)
- [Administrators](#administrators)
- [Deployment](#deployment)
- [Security review](#security-review)
- [Accessibility](#accessibility)
- [Known limitations](#known-limitations)
- [Division of work](#division-of-work)

## Features

| Area | What you can do |
| --- | --- |
| Accounts | Register with your name, sign in and out. Sign-up always creates a regular user. |
| Projects | Create a room (width × length in meters), rename it in the editor, duplicate it, delete it (with confirmation). |
| Editor | Scaled plan with a grid and wall measurements. Add furniture from the catalog; drag, rotate in 90° steps and resize, by mouse, touch or keyboard. Doors and windows on any wall. Undo and redo. Unsaved-changes warning. Drafts with problems can be saved. |
| Checks | Overlaps and furniture outside the room are flagged with an icon, a pattern and text (never colour alone). Furniture in a door's swing gets a heads-up that doesn't block anything. |
| Analysis | Floor area, area used by furniture, free area and occupancy. Numbers are withheld while there are placement problems, with links straight to each problem. |
| AI | "Get recommendations" asks Google Gemini for 3 to 5 short suggestions, built only from the room's measurements. |
| Admin | Add, edit, retire and restore catalog items; choose each item's drawing; manage categories. Retired items stay in existing layouts but can't be newly placed. |
| Phones | Every screen works from 375 px wide; the editor's panels become bottom sheets. |

The app also runs as a **prototype** with demo data and no backend, which is what the automated browser tests use:

- `dana@demo.test` (regular user)
- `admin@demo.test` (administrator)

In prototype mode, any password with 8+ characters works for these demo accounts. **Real demo accounts for the live site are provided through the course submission channel, never in this repository.**

The account menu has **Test controls** that simulate save failures and AI failures. They affect only your own browser tab until you reload (DECISIONS D-25).

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["React app<br/>(Vite, TypeScript, Tailwind)"]
    GEO["Geometry rules<br/>src/lib/geometry.ts"]
    UI --- GEO
  end
  subgraph Vercel
    STATIC["Static files<br/>+ security headers (CSP)"]
  end
  subgraph Supabase
    AUTH["Auth<br/>(email + password)"]
    API["REST API<br/>(PostgREST)"]
    DB[("Postgres<br/>row-level security<br/>validated functions")]
    FN["Edge Function<br/>recommend"]
  end
  GEM["Google Gemini API"]

  STATIC -->|serves| UI
  UI -->|sign in| AUTH
  UI -->|"reads, save_project(), duplicate_project()<br/>with the user's token"| API --> DB
  UI -->|"{ projectId }"| FN
  FN -->|"loads project as the user (RLS)<br/>claim_ai_request() rate limit"| DB
  FN -->|"measurements only<br/>key in server secret"| GEM
  GEO -.->|same file, reused| FN
```

- **The browser only holds the public key.** What each request may do is decided in the database by row-level security and by validated functions (`save_project`, `duplicate_project`), so a request that bypasses the UI gets the same answer (DECISIONS D-20).
- **One set of geometry rules.** `src/lib/geometry.ts` is used by the editor, the analysis page and the AI function, so all three agree on overlaps, boundaries, metrics and door swings.
- **The Gemini key never reaches the browser.** It is a Supabase Edge Function secret.

```
src/
  components/      shared UI (dialogs, sheets, furniture drawings, app shell)
  features/        auth, projects, editor, analysis, admin screens
  lib/             geometry, validation, formatting, Supabase client
  store/           data stores: Supabase (live) and in-memory (prototype)
supabase/
  migrations/      schema, row-level security, functions, rate limit
  functions/recommend/   the AI Edge Function (+ its unit tests)
  seed.sql         demo catalog
tests/db/          server-rule tests against a local Supabase
e2e/               browser tests (Playwright) and accessibility scans
```

## Data model (ERD)

All lengths are meters (`numeric(8,3)`). Constraints are enforced in the database.

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "has"
    PROFILES ||--o{ PROJECTS : owns
    PROJECTS ||--o{ PLACED_ITEMS : contains
    PROJECTS ||--o{ OPENINGS : has
    FURNITURE ||--o{ PLACED_ITEMS : "placed as"
    CATEGORIES ||--o{ FURNITURE : groups
    AUTH_USERS ||--o{ AI_REQUESTS : "rate limit"

    PROFILES {
        uuid id PK "= auth user id"
        text name "1-150 chars"
        text role "user | admin"
        timestamptz created_at
    }
    PROJECTS {
        uuid id PK
        uuid user_id FK
        text name "1-150 chars"
        numeric room_width "0.5-100 m"
        numeric room_length "0.5-100 m"
        timestamptz created_at
        timestamptz updated_at
    }
    PLACED_ITEMS {
        uuid id PK
        uuid project_id FK "cascade delete"
        uuid furniture_id FK "restrict"
        numeric x "-100 to 200"
        numeric y "-100 to 200"
        numeric width "0.05-50 m"
        numeric length "0.05-50 m"
        smallint rotation "0 | 90 | 180 | 270"
    }
    OPENINGS {
        uuid id PK
        uuid project_id FK "cascade delete"
        text kind "door | window"
        text wall "top | right | bottom | left"
        numeric offset ">= 0, fits the wall"
        numeric width "0.3-5 m"
        text hinge "start | end"
    }
    FURNITURE {
        uuid id PK
        text name "1-150 chars"
        uuid category_id FK "restrict"
        numeric default_width "0.05-50 m"
        numeric default_length "0.05-50 m"
        text status "active | inactive"
        text symbol "null = from name"
    }
    CATEGORIES {
        uuid id PK
        text name "unique"
        boolean active
    }
    AI_REQUESTS {
        bigint id PK
        uuid user_id FK
        timestamptz created_at
    }
```

`AUTH_USERS` is Supabase's own `auth.users` table, which holds emails and password hashes. Our tables never store either.

## Run it locally

Needs Node 22 (see `.nvmrc`).

```bash
npm install
npm run dev
```

Open http://localhost:5173. Without environment variables the app runs as the prototype, with the demo accounts above.

To use a real database on your machine (needs Docker):

```bash
npx supabase start
```

This applies the migrations and seed, then prints a local URL and anon key. Put them in `.env.local` (see below) and restart `npm run dev`. Stop it with `npx supabase stop`.

## Environment variables

Copy `.env.example` to `.env.local` (git-ignored).

| Name | Where | Secret? |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Browser build (`.env.local`, Vercel) | No: public by design |
| `VITE_SUPABASE_ANON_KEY` | Browser build (`.env.local`, Vercel) | No: row-level security decides what it can do |
| `GEMINI_API_KEY` | Supabase → Edge Functions → Secrets | **Yes**: server only |
| `GEMINI_MODEL` | Supabase → Edge Functions → Secrets | No (optional, default `gemini-flash-lite-latest`) |

The Supabase service-role key is not used by the app at all.

## Tests

| Command | What it runs |
| --- | --- |
| `npm test` | **The single test command** for the graded acceptance tests that need no setup: 86 unit tests for geometry (AC-01, 03 to 07, 16 and edge cases), furniture drawings, and the AI prompt and reply checks. |
| `npm run test:e2e` | 41 browser tests (Playwright, Chromium) on desktop and phone sizes: every user and admin flow, AC-01 to AC-16 in the UI, and axe accessibility scans. Starts the app itself. |
| `npm run test:db` | 43 server tests against a local Supabase (needs Docker): row-level security, roles, validation, save and duplicate (AC-02, 08 to 12, 15), and the AI function with a fake Gemini (AC-13, 14). |
| `npm run check` | Lint, type check, unit tests and build. |

GitHub Actions runs `check`, `test:db` and `test:e2e` on every push and pull request. The tests never call Google: they use a fake Gemini.

## AI recommendations (Gemini)

The `recommend` Edge Function answers the analysis page's "Get recommendations":

1. It checks the caller's sign-in, then loads the project **with their own permissions**, so nobody can ask about someone else's room.
2. It applies a **rate limit** stored in the database: one request every 20 seconds and 10 an hour per user.
3. It sends Gemini **only measurements**: room size, furniture labels, sizes, positions and rotations, doors and windows, the metrics and the detected problems. Never names, emails, project names or ids.
4. It **checks the reply** against a JSON schema, keeps at most 5 short suggestions, and the page shows them as plain text.

Every failure (no key, Gemini busy, timeout, unusable answer) shows a clear message with Retry, and the editor and analysis keep working.

To deploy or update it:

```bash
npx supabase functions deploy recommend --no-verify-jwt
```

`--no-verify-jwt` is intended: the function verifies the caller itself (DECISIONS D-29).

## Administrators

Sign-up always creates a regular user. To make someone an admin, they register normally, then an operator runs [`supabase/admin/promote-admin.sql`](supabase/admin/promote-admin.sql), with their email, in the Supabase SQL Editor.

## Deployment

- **Frontend:** Vercel builds `main` on every merge (`npm run build`, output `dist/`). `vercel.json` routes every path to the app and sets the security headers.
- **Database:** migrations in `supabase/migrations/` are applied to the hosted project in order.
- **Edge Function:** deployed with the command above.

## Security review

Checked on 2026-12-31. The details and reasoning are in DECISIONS D-04 to D-06, D-16, D-20, D-29 and D-31.

| Area | What we check or enforce | Result |
| --- | --- | --- |
| Authorization | Row-level security on every table; projects, items and openings readable only by their owner; catalog writable only by admins; layouts written only through validated functions. | **Pass.** Database tests try every rule directly (AC-10, AC-11). Signed out, the live API refuses every table and function. |
| Privilege escalation | Sign-up can't choose a role; only `name` is user-editable on profiles (column grants). | **Pass**, tested. |
| Input validation | Client forms plus database constraints and function checks: finite positive sizes, allowed rotations, opening limits, length caps. | **Pass**, tested with malformed requests that bypass the UI. |
| Secrets | No secrets in the repository or its history (scanned for key and token patterns). The browser holds only the public key; the Gemini key is a server secret; the service-role key is unused. | **Pass.** |
| AI function | Sign-in and ownership checked before anything else; rate limit per user; only measurements sent; catalog names cleaned and sent as JSON data; reply schema-checked and shown as text; key in a header, never logged. | **Pass**, 23 tests with a fake Gemini. |
| Browser hardening | Content-Security-Policy (scripts and styles only from our own site, connections only to our Supabase project), HSTS, `X-Frame-Options: DENY`, `nosniff`, referrer and permissions policies. | **Pass.** The whole browser suite and a CSP-violation check pass against the production build with these headers. |
| Dependencies | `npm audit`. | **0 known vulnerabilities.** |
| CI | GitHub Actions has read-only repository permissions and no secrets. | **Pass.** |
| Accepted | The trigger helper `touch_updated_at` keeps Postgres's default execute grant. The API never exposes trigger functions, so it can't be called. | Accepted. |

## Accessibility

- **Automated scan:** axe-core checks every screen and its key states (dialogs, errors, recommendations) against WCAG 2.1 A and AA, on desktop and phone, as part of `npm run test:e2e`.
- **Keyboard:** sign-in, focus rings, dialog focus traps and focus return, and moving furniture with the arrow keys are covered by tests.
- **Beyond colour:** problems use an icon, a pattern and text. A withheld number reads as "not available until the placement problems are fixed" to screen readers.
- **Fixes made in this review:** see DECISIONS D-30.

## Known limitations

- Rooms are rectangles; furniture rotates in 90° steps and is treated as rectangles (SPEC §12).
- AI suggestions can be wrong and depend on Google's free tier, which may be slow or busy at times. Free-tier requests may be used by Google to improve its models; only room measurements are sent.
- The rate limit is per user, so a person with several accounts gets several allowances.
- No email confirmation or password reset: accounts are for course use with synthetic data.
- Browser tests run in Chromium only.

## Division of work

Per SPEC §13, both of us are responsible for understanding the whole codebase.

| Area | Owner |
| --- | --- |
| Interface, room workspace and editing tools (Student A) | Rahaf Tannous |
| Database, authentication, authorization, catalog administration, AI integration (Student B) | Sarah Abu Salah |
| Specification, testing, security, documentation, reviewing AI-generated code | Sarah Abu Salah and Rahaf Tannous |
