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

The account menu (top-right avatar) has **Prototype controls** to simulate save failures and AI failures, and to reset the demo data.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app at http://localhost:5173 |
| `npm test` | Geometry unit tests (AC-01, AC-03 to AC-07, AC-16 door clearance) |
| `npm run lint` | oxlint: correctness, React hooks and accessibility rules |
| `npm run typecheck` | TypeScript, no output files |
| `npm run build` | Type-check and build to `dist/` |
| `npm run check` | All of the above, the same steps CI runs on every push |

## Backend setup (Phase 0 onwards)

The prototype still runs on its mock store. These steps prepare the real backend that Phase 1 connects.

### Environment variables

Copy `.env.example` to `.env.local` (git-ignored) and fill in:

| Name | Where to find it | Secret? |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Supabase → Project Settings → API | No, it's public |
| `VITE_SUPABASE_ANON_KEY` | Supabase → Project Settings → API → anon / public key | No: row-level security decides what it can do |

The service-role key and the AI provider key never go in `.env` files or the browser. They're stored as Supabase Edge Function secrets in Phase 6.

### Local Supabase (optional, needs Docker)

```bash
npx supabase start
```

This starts Postgres, auth and the REST API locally and prints a local URL and anon key for `.env.local`. These local keys only work on your machine. Configuration is in `supabase/config.jsonc`: 8-character minimum password, no email confirmation, sign-up on.

```bash
npx supabase stop
```

### Deployment

Vercel builds the app with `npm run build` and serves `dist/`. `vercel.json` sends every route to the app and adds basic security headers.
