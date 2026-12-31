# Blueprint — Implementation Plan

Status: **approved; implementation starts with the Frontend Prototype phase once the team gives the go-ahead.** `SPEC.md` remains the source of truth; this plan only describes how we build it.

## 1. Approved stack

- **Frontend:** React + TypeScript + Vite SPA, Tailwind CSS (palette and Inter as design tokens), Zod for validation, SVG room canvas.
- **Backend:** Supabase — Postgres, Auth, Row Level Security, transactional RPCs, Edge Functions.
- **Hosting:** Vercel (or Netlify). No deployment freeze rules known yet; confirm with the course.
- **Tests:** Vitest (geometry, components), Playwright (e2e), RLS/authorization tests against local Supabase. Single command: `npm test`.
- **AI provider:** Google Gemini, chosen by the owner at Phase 6 (DECISIONS D-29). Key lives only in Edge Function secrets. Tests use a fake.

Alternatives considered and not chosen: Next.js + Postgres + Auth.js (more hand-rolled security), Express + React + Postgres (most work), Firebase (weaker relational integrity).

## 2. Architecture

```
Browser (React SPA)
 ├─ pages: Auth · Projects · Editor · Analysis · CatalogAdmin
 ├─ lib/geometry (pure, no UI deps; shared by editor, analysis, tests)
 └─ supabase-js ──► Supabase
       ├─ Auth (JWT)
       ├─ Postgres + RLS + CHECK constraints
       │    └─ RPCs: save_project_layout(), duplicate_project() (transactional)
       └─ Edge Function: recommend-layout
            ├─ verifies JWT and project ownership
            ├─ reads layout from DB, recomputes metrics, bounds input
            ├─ rate-limits (table-backed)
            └─► AI provider (key in function env only)
```

## 3. Schema (meters, `numeric(8,3)`)

```
profiles(id uuid PK → auth.users, name text, role text CHECK in ('user','admin') default 'user')
categories(id PK, name unique not null, active bool)
furniture(id PK, name not null, category_id FK→categories RESTRICT,
          default_length >0, default_width >0, status CHECK in ('active','inactive'))
projects(id PK, user_id FK→profiles CASCADE, name not null,
         room_length >0, room_width >0, created_at, updated_at)
placed_items(id PK, project_id FK→projects ON DELETE CASCADE,
             furniture_id FK→furniture RESTRICT,
             x, y finite, length >0, width >0,
             rotation CHECK in (0,90,180,270))
openings(id PK, project_id FK→projects ON DELETE CASCADE,
         kind CHECK in ('door','window'), wall CHECK in ('top','right','bottom','left'),
         offset >=0, width 0.3–5, hinge CHECK in ('start','end'))   -- added 2026-12-17
ai_requests(id, user_id, project_id, created_at)
```

- `role` is not client-writable; a trigger forces `'user'` on sign-up. Admins are provisioned by a server-side seed script.
- Catalog items and categories are deactivated, never hard-deleted.
- RLS: projects owner-only (admins get no special access); placed_items authorized via parent project; furniture/categories readable by authenticated users, writable only by admins.
- Saving a layout and duplicating a project are single transactions.

## 4. Repository structure

```
/SPEC.md  README.md  DECISIONS.md  AI-DISCLOSURE.md
/docs/wireframes.png  /docs/PLAN.md
/src
  /app  /features/{auth,projects,editor,analysis,catalog-admin}
  /lib/geometry  /lib/validation  /components  /styles
/supabase/{migrations,seed,functions/recommend-layout,tests}
/e2e  /scripts  .env.example
```

## 5. Phases and completion criteria

The **Frontend Prototype phase (P) comes first** (team decision): we design and approve the UI as a prototype with fake data before any backend logic. Later phases wire the approved screens to real data.

| Phase | Scope | Done when |
|---|---|---|
| P. Frontend prototype | Clickable frontend prototype of all five screens with fake in-memory sample data (no database, auth or backend): blueprint styling, responsive/mobile layouts, and an editor with working drag, rotate and resize. Built from the wireframes, the SPEC palette and the reference images in `docs/references/` (editor workspace layout; auth screen with a layered blueprint-sketch background and corner-handle boxes, in our own light palette and Inter font) | Team reviews the prototype on desktop and a 375px viewport and approves the look and feel; changes are recorded in DECISIONS.md |
| 0. Foundation | Vite + TS, lint, CI, tokens, `.env.example`, DECISIONS.md skeleton, local Supabase | `npm test` and `npm run build` pass in CI; empty app deploys to a public URL |
| 1. Schema and auth | Migrations, RLS, profiles trigger, register (with name), login, logout, guards, admin seed script | AC-10, AC-11 pass; sign-up creates users only; protected routes redirect |
| 2. Catalog and projects | Catalog seed; project CRUD with delete confirmation; duplicate RPC; catalog admin with categories | AC-02 (server), 09, 11, 12, 15 pass; both role flows work |
| 3. Geometry engine | Pure functions + unit tests | AC-03 to AC-07 pass as unit tests incl. tolerance and rotation |
| 4. Room editor | SVG canvas, grid, dimensions, drag/touch, property panel, warnings (icon + pattern, not color alone), save + unsaved guard, undo/redo, extras, responsive drawers | AC-01, 06, 08 pass; works on desktop and 375px viewport |
| 5. Space Analysis | Metrics, donut, issues, "unavailable" state, return to editor | AC-07 shown in UI; metrics withheld for invalid layouts |
| 6. AI recommendations | Edge Function, rate limit, bounds, loading/empty/error/retry, mocked tests | AC-13, 14 pass; no key in client or Git history |
| 7. Hardening and release | Accessibility, e2e, security review, README, ERD, AI-DISCLOSURE, DECISIONS, deploy, tag `v1.0` | All 16 ACs pass; docs complete; deployed app verified with demo accounts |

## 6. Approved decisions

1. Stack as above (Supabase + React/TS/Vite).
2. Vercel hosting; no freeze rules assumed until the course confirms.
3. AI provider decided at Phase 6.
4. Registration requires a display name ("Welcome back, <name>").
5. No email confirmation; password reset out of scope.
6. Limits: room sides 0.5–100 m; item sides 0.05–50 m; ≤200 items per project; names ≤150 characters (projects, furniture, users).
7. Drafts with geometric warnings may be saved and are marked as invalid layouts. The server rejects only malformed data.
8. Analysis and AI read the saved layout from the database; "Analyze" saves first.
9. Rotation keeps the top-left anchor fixed; resulting out-of-bounds is flagged, not auto-corrected.
10. Tolerance `EPS = 1e-6` used identically on client and server.
11. Catalog dimensions entered in cm, stored in meters.
12. Editor extras beyond SPEC.md (approved): undo/redo (Ctrl+Z / Ctrl+Shift+Z, buttons; history cleared on reopen), arrow-key nudge, Delete key, Ctrl+D duplicate item, snap-to-grid toggle (off by default, 5 cm), item name labels with size when selected, zoom and fit-to-room.
13. Excluded: multi-select, cross-project copy/paste, auto-save, image export.
14. Build order: the Frontend Prototype phase (P) comes before Phase 0.
15. Work branch: `claude/elegant-franklin-egp3k9`.
16. *(2026-12-17)* Doors and windows added to scope (SPEC FR-03, §6, §7, AC-16). Door swing is an advisory heads-up, never invalidates metrics. Up to 20 openings per project. Openings are saved, duplicated and deleted together with the project.
17. *(2026-12-17)* Mouse wheel zooms the canvas around the cursor; panning is by dragging empty space.
18. *(2026-12-28)* Layout writes go only through the `save_project` / `duplicate_project` functions (DECISIONS D-20). The app switches to Supabase for accounts and data together; Phase 2's remaining work is admin polish and its own acceptance checks (D-21).
19. *(2026-12-31)* Phase 7: browser tests run against the prototype build in CI (`npm run test:e2e`, with axe accessibility scans); the release adds a Content-Security-Policy (DECISIONS D-30, D-31).

## 7. Risks

Authorization gaps (mitigated by cross-user tests), non-atomic save/duplicate (transactional RPCs), AI cost/abuse/prompt injection (bounds, rate limit, plain-text rendering, mocks), touch-drag bugs (pointer events plus numeric fields), client/server geometry drift (shared tolerance and tests), unknown deployment freeze rules.
