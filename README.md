# blueprint-vc
final project for vibe coding class [tbd]

Blueprint is an interactive 2D interior space planner.

**Live:** https://blueprint-vc-liart.vercel.app (Vercel deploys `main` on every merge)

See `SPEC.md` for requirements, `docs/PLAN.md` for the implementation plan and `DECISIONS.md` for the decisions log.

## Current status: Frontend Prototype (Phase P)

A clickable prototype of all five screens running on **fake in-memory data** (no database, real authentication or AI yet). Data is kept in the browser's localStorage so changes survive a refresh.

### Run it locally

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

### Demo accounts (prototype only)

- `dana@demo.test` (regular user)
- `admin@demo.test` (administrator)

Any password with 8+ characters works. You can also register a new account.

The account menu (top-right avatar) has **Prototype controls** to simulate save failures and AI failures, and to reset the demo data. On the live site the same switches are called **Test controls** (DECISIONS D-25); they affect only your own browser tab until you reload.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app at http://localhost:5173 |
| `npm test` | Geometry unit tests (AC-01, AC-03 to AC-07, AC-16 door clearance) |
| `npm run lint` | oxlint: correctness, React hooks and accessibility rules |
| `npm run typecheck` | TypeScript, no output files |
| `npm run build` | Type-check and build to `dist/` |
| `npm run test:db` | Database rule tests (AC-02, 08 to 12, 15 on the server; roles; RLS) against local Supabase |
| `npm run check` | Lint, typecheck, unit tests and build: the same steps CI runs on every push |

## Backend

The app has two modes, chosen when it starts:

- **Live:** with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set, accounts, projects and the catalog are stored in Supabase.
- **Prototype:** without them, it falls back to the fake in-memory data described above.

Everything the server enforces is in `supabase/migrations/`: tables, constraints, row-level security, and the `save_project` and `duplicate_project` functions. `supabase/seed.sql` adds the demo catalog.

### Environment variables

Copy `.env.example` to `.env.local` (git-ignored) and fill in:

| Name | Where to find it | Secret? |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Supabase → Project Settings → API | No, it's public |
| `VITE_SUPABASE_ANON_KEY` | Supabase → Project Settings → API → anon / public key | No: row-level security decides what it can do |

The service-role key and the Gemini key never go in `.env` files or the browser.

### AI recommendations (Gemini)

The `recommend` Edge Function (`supabase/functions/recommend/`) answers the analysis page's "Get recommendations".

- **Checks:** it signs the caller in, loads the project with their own permissions (so only the owner can ask), and applies a rate limit of one request every 20 seconds and 10 an hour per user, stored in the database.
- **What Gemini gets:** room and furniture measurements, the computed metrics and the detected issues. Never names, emails or the project name.
- **The reply:** it's checked (at most 5 short suggestions) and shown as plain text.

Set it up once in the Supabase dashboard, under **Edge Functions → Secrets**:

| Secret | Value |
| --- | --- |
| `GEMINI_API_KEY` | A key from Google AI Studio (aistudio.google.com → Get API key). Required. |
| `GEMINI_MODEL` | Optional. Defaults to `gemini-flash-lite-latest`. |

Deploy or update it with `npx supabase functions deploy recommend --no-verify-jwt` (the function checks sign-in itself). The tests use a fake Gemini, so they need no key: `npm test` covers the prompt and reply checks, and `npm run test:db` covers the function against a local database.

### Local Supabase (optional, needs Docker)

```bash
npx supabase start
```

This starts Postgres, auth and the REST API locally, applies the migrations and seed, and prints a local URL and anon key for `.env.local`. Then `npm run test:db` runs the database rule tests. These local keys only work on your machine. Configuration is in `supabase/config.jsonc`: 8-character minimum password, no email confirmation, sign-up on.

```bash
npx supabase stop
```

### Administrators

Sign-up always creates a regular user. To make someone an admin, they register normally, then an operator runs `supabase/admin/promote-admin.sql` (with their email) in the Supabase SQL Editor.

### Deployment

Vercel builds the app with `npm run build` and serves `dist/`. `vercel.json` sends every route to the app and adds basic security headers.
