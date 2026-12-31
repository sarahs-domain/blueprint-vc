# Decisions log

Each entry records a significant decision: what we chose, why, and the commit where it landed. Newest entries are at the bottom. Entries marked **AI proposal** record suggestions from the AI coding assistant that we rejected or revised.

Commit links point to `sarahs-domain/blueprint-vc`.

---

### D-01 · 2026-12-17 · Stack: React + TypeScript + Vite on Supabase, hosted on Vercel

**Decision:** A single-page app (React, TypeScript, Vite, Tailwind CSS) with Supabase for Postgres, authentication and row-level security, and Vercel for hosting.
**Why:** It's one language end to end, needs no custom server to maintain, and enforces ownership in the database (row-level security), not only in the UI. It's also well documented, which matters for a two-person course team.
**Commit:** [f5624b6](https://github.com/sarahs-domain/blueprint-vc/commit/f5624b6)

### D-02 · 2026-12-17 · Build a clickable frontend prototype first (Phase P)

**Decision:** Before any backend work, build all five screens against fake in-memory data and agree on the look and feel.
**Why:** Layout and interaction problems are cheaper to find in a prototype than after the database is wired in. The prototype keeps the real server rules in mind (ownership checks, role checks, validation) so the screens won't need redesigning later.
**Commits:** [24a2ee1](https://github.com/sarahs-domain/blueprint-vc/commit/24a2ee1), [4b3e72d](https://github.com/sarahs-domain/blueprint-vc/commit/4b3e72d), [e0fdb9b](https://github.com/sarahs-domain/blueprint-vc/commit/e0fdb9b)

### D-03 · 2026-12-17 · Drafts with placement problems can be saved

**Decision:** Saving is allowed while furniture overlaps or sits outside the room. The project is saved as a draft and marked invalid until fixed. Only malformed data (wrong types, non-finite numbers, out-of-range sizes) is rejected.
**Why:** SPEC FR-03 says users must be able to fix placements "without losing work". Blocking the save would lose work on a failed save or when the user leaves.
**Commit:** [e0fdb9b](https://github.com/sarahs-domain/blueprint-vc/commit/e0fdb9b)

### D-04 · 2026-12-17 · Security: public sign-up always creates a regular user

**Decision:** Registration never accepts a role from the client. Every new account is a `user`. Administrators are created only by a server-side seed script. The prototype store mirrors this, and Phase 1 will enforce it with a database trigger.
**Why:** If sign-up accepted a role field, anyone could make themselves an admin by editing the request (privilege escalation).
**Commit:** [e0fdb9b](https://github.com/sarahs-domain/blueprint-vc/commit/e0fdb9b)

### D-05 · 2026-12-17 · Security: "Project not found" for both missing and other users' projects

**Decision:** Opening a project id that doesn't exist and opening someone else's project give the exact same response: "This project doesn't exist or you don't have access to it."
**Why:** Different messages would let an attacker confirm which project ids exist (an enumeration leak). This supports AC-10.
**Commit:** [e0fdb9b](https://github.com/sarahs-domain/blueprint-vc/commit/e0fdb9b)

### D-06 · 2026-12-17 · Security: post-login redirect stays inside the user's own area

**Decision:** After sign-in, the "return to where you were" redirect is followed only if it points inside the signed-in role's own area (`/projects` for users, `/admin` for admins). Otherwise the user goes to their home page. Sign-out also navigates away before clearing the session.
**Why:** Testing found that after an admin signed out, the next user to sign in was sent to `/admin/catalog`. They were blocked, but it was confusing and leaked the previous person's location. Limiting redirects to the user's own area also prevents open-redirect tricks.
**Commit:** [e0fdb9b](https://github.com/sarahs-domain/blueprint-vc/commit/e0fdb9b)

### D-07 · 2026-12-17 · **AI proposal (revised):** the mouse wheel should zoom, not pan

**Proposal:** The assistant first mapped the mouse wheel to panning the canvas, with Ctrl+wheel to zoom, as in some design tools.
**Decision:** The wheel zooms around the cursor. Panning is by dragging empty space, and the zoom buttons stay.
**Why:** In user testing, scrolling to zoom was what we expected, and it matches common floor-plan tools. Zooming around the cursor keeps the spot you're looking at in place.
**Commit:** [8d718b1](https://github.com/sarahs-domain/blueprint-vc/commit/8d718b1)

### D-08 · 2026-12-17 · **AI proposal (revised):** a calmer, plain-language analysis page

**Proposal:** The first analysis page led with a red "metrics unavailable" banner, a table of overlaps and out-of-bounds items, and a footprints table.
**Decision:** The page now opens with a one-line summary ("A comfortable, balanced room", "Almost there: 2 things to fix"). Each problem is one calm note with a **Show me** link that opens the editor with that item selected. Recommendations are the main content, and the sizes table is folded into "Details", shown in catalog orientation with a "rotated" tag. Placement problems are handled mainly in the editor, which no longer shows the warning styling while an item is still being dragged. Wording is plain ("Desk pokes 11 cm through the right wall") and there's a one-click **Move inside** fix.
**Why:** The page felt technical and alarming for a planning tool. Problems are fixed in the editor, so the analysis page should summarise and point there.
**Commit:** [8d718b1](https://github.com/sarahs-domain/blueprint-vc/commit/8d718b1)

### D-09 · 2026-12-17 · **AI proposal (rejected):** flagging a 5 cm nightstand gap as a "tight walkway"

**Proposal:** The prototype's recommendation rules flagged any gap under 60 cm between facing furniture as a tight walkway, including the 5 cm gap between a bed and its nightstand.
**Decision:** Gaps under 20 cm are treated as intentional placement, not walkways. A gap is also ignored if another piece of furniture fills it.
**Why:** A nightstand right next to a bed is correct, and a tip telling you to move it would make users distrust every other tip. This also guides the real AI prompt in Phase 6.
**Commit:** [e0fdb9b](https://github.com/sarahs-domain/blueprint-vc/commit/e0fdb9b)

### D-10 · 2026-12-17 · Scope change: doors and windows

**Decision:** Users can mark doors and windows on walls (SPEC FR-03, §6 Openings, §7, AC-16). A door's swing is a keep-clear area. Furniture inside it gets an amber **heads-up**, which does not make the layout invalid or hide the metrics. Windows are marks on the wall. New projects show a "Start with doors and windows" card on the canvas (with "Skip for now"), and the Room panel and analysis page remind you if no door is marked. There's no extra step in the new-project dialog.
**Why:** Without doors, the planner can't tell you the one thing most people get wrong: blocking the door. Making the swing a heads-up keeps the SPEC's validity rules (overlap and bounds) unchanged. The setup card makes openings hard to miss without forcing anyone through a wizard.
**Commit:** [8d718b1](https://github.com/sarahs-domain/blueprint-vc/commit/8d718b1)

### D-11 · 2026-12-17 · Visual identity: gradient user pages, cyanotype admin, serif wordmark

**Decision:** User pages use a soft low-hue gradient with a faint grid and white cards. The admin area uses a dark navy "cyanotype" theme, like a master blueprint, so it's always obvious you're in admin mode. The editor canvas stays light for legibility. The logo wordmark is "blueprint." in Instrument Serif Italic with a coloured dot, plus a light version for the dark admin header. This is the only exception to Inter (SPEC §11 updated).
**Why:** The first prototype felt too white and flat. A distinct admin theme reduces the risk of making catalog changes by mistake.
**Commit:** [8d718b1](https://github.com/sarahs-domain/blueprint-vc/commit/8d718b1)

### D-12 · 2026-12-17 · Furniture symbols are inferred from the item name

**Decision:** The top-down symbol (bed, sofa, desk, plant…) is chosen from keywords in the catalog item's name, with a plain rectangle as the fallback. No extra database field is needed.
**Why:** It keeps the schema exactly as SPEC §6 defines it. Admins don't have to choose an icon, and an unknown name still draws correctly.
**Commit:** [e0fdb9b](https://github.com/sarahs-domain/blueprint-vc/commit/e0fdb9b)

### D-13 · 2026-12-17 · Prototype demo accounts are fake and local only

**Decision:** The prototype's demo logins (`dana@demo.test`, `admin@demo.test`, …) exist only in the browser's mock store, use reserved `.test` domains, and protect no real data. Real demo accounts for the deployed app will be shared through the course submission channel, not the repository (SPEC §14).
**Why:** The README needs a way to review the prototype, but real credentials must never be in Git.
**Commit:** [e0fdb9b](https://github.com/sarahs-domain/blueprint-vc/commit/e0fdb9b)

### D-14 · 2026-12-17 · Frontend prototype approved

**Decision:** The team reviewed the prototype on desktop and phone, including doors and windows, the reworked analysis page, the new themes and the logo, and approved the look and feel. Phase P is complete; the next step is Phase 0 (foundation).
**Why:** This was Phase P's completion criterion in `docs/PLAN.md`.
**Commit:** [1e5f12c](https://github.com/sarahs-domain/blueprint-vc/commit/1e5f12c)

### D-15 · 2026-12-28 · **AI proposal (revised):** oxlint instead of ESLint

**Proposal:** The plan said "lint" and the assistant reached for ESLint with `typescript-eslint`, the usual setup.
**Decision:** We use oxlint, with its TypeScript, React, React hooks, accessibility (`jsx-a11y`) and Vitest rules. CI fails on any warning.
**Why:** `typescript-eslint` supports TypeScript only up to 6.0, and this project is on TypeScript 7. oxlint doesn't depend on the TypeScript compiler, is fast, and covers the same rules we need. Its first run found real bugs that we fixed: a ref written during render, an effect that caused an extra render, and a render-time read of stale store state in `getProject`. We turned off `prefer-tag-over-role`, because the plan's items are SVG shapes, where `<button>` can't be used. A few mouse-only conveniences, like clicking the dark backdrop to close a dialog, have inline exceptions with a comment explaining the keyboard alternative.
**Commit:** [3b289b7](https://github.com/sarahs-domain/blueprint-vc/commit/3b289b7)

### D-16 · 2026-12-28 · Security: least-privilege CI and security headers

**Decision:** The CI workflow runs with read-only repository permissions (`contents: read`) and needs no secrets. `vercel.json` sends `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` (the app can't be embedded by other sites, which blocks clickjacking), a strict referrer policy and a Permissions-Policy that turns off camera, microphone and location.
**Why:** A CI job that pull requests can trigger shouldn't be able to write to the repo or read secrets. The headers are cheap protection for a public URL.
**Commit:** [3b289b7](https://github.com/sarahs-domain/blueprint-vc/commit/3b289b7)

### D-17 · 2026-12-28 · Supabase auth settings match the app's rules

**Decision:** In `supabase/config.jsonc`: minimum password length 8 (same as the sign-up form), email confirmation off (decision 5 in PLAN.md), site URL `http://localhost:5173`. Realtime and Storage are switched off because the app uses neither. The hosted project must get the same settings in its dashboard.
**Why:** If the server allowed shorter passwords than the form, a request that bypasses the UI could create weak accounts. Turning off unused services shrinks what's exposed.
**Commit:** [3b289b7](https://github.com/sarahs-domain/blueprint-vc/commit/3b289b7)

### D-18 · 2026-12-28 · `main` is the release branch; work reaches it by pull request

**Decision:** Vercel deploys `main` to https://blueprint-vc-liart.vercel.app. Day-to-day work happens on `claude/elegant-franklin-egp3k9`, and it reaches `main` through a pull request that CI must pass and a team member merges. PR [#1](https://github.com/sarahs-domain/blueprint-vc/pull/1) brought in the approved prototype and Phase 0. The final `v1.0` tag goes on `main`.
**Why:** The first deployment showed a 404 because `main` had no app code. Merging by pull request keeps `main` always deployable, gives a review point at each milestone, and matches the course's release-tag requirement.
**Commit:** [77a4000](https://github.com/sarahs-domain/blueprint-vc/commit/77a4000)

### D-19 · 2026-12-28 · Phase 0 complete

**Decision:** Phase 0 is done. CI passes on every push; the app is live at the public URL; every route loads, including direct links (SPA rewrite); the four security headers are served; and the full 42-step browser walkthrough passes against the live site.
**Why:** These are Phase 0's completion criteria in `docs/PLAN.md`. Next: Phase 1, schema and auth on Supabase.
**Commit:** [77a4000](https://github.com/sarahs-domain/blueprint-vc/commit/77a4000)

### D-20 · 2026-12-28 · Security: layouts are written only through validated database functions

**Decision:** Users can read their own projects, items and openings, but can't insert or change items and openings directly. All layout writes go through `save_project`, and copies through `duplicate_project`. Each runs in one transaction and checks ownership, limits (200 items, 20 openings), sizes, rotation, doors fitting their wall, and that newly placed furniture is still in the catalog. Supabase's default "everything for every signed-in user" table grants are revoked and replaced with the minimum per table and column (for example, a user may update only their own `name`, never `role`). Item ids come from the browser, so their key is `(project_id, id)`: one user's ids can never collide with, or reveal, another user's rows. Admins get no access to users' projects.
**Why:** Row-level security alone decides *whose* rows you touch, not whether the data makes sense. A validated function makes "reject malformed data, allow drafts with warnings" (PLAN decision 7) hold even for requests that bypass the UI. AC-12's "retired items stay in existing layouts but can't be newly placed" needs to know what was there before the save, which only a function can check.
**Evidence:** `tests/db/rules.test.ts`, 18 tests run in CI against a real database. Deliberately weakening one policy made the matching test fail.
**Commit:** [ad6dee9](https://github.com/sarahs-domain/blueprint-vc/commit/ad6dee9)

### D-21 · 2026-12-28 · **AI proposal (revised):** connect accounts and data together, not accounts first

**Proposal:** The plan put real sign-in in Phase 1 and projects and the catalog in Phase 2, so the assistant first planned to wire only sign-in into the app.
**Decision:** The database side followed the plan's split, but the app switched to Supabase for accounts, projects and the catalog in one step (`src/store/supabaseStore.ts`). It has the same interface as the prototype store, so no screen changed. The prototype store stays as the fallback when no Supabase settings are present.
**Why:** Real accounts with fake local projects would have needed temporary glue code, and a confusing live site where projects silently stay in one browser. The browser walkthrough against a real database covers sign-up, projects, saving, duplicating, deleting, privacy between users and admin retirement: 23 steps, all passing.
**Commit:** [ad6dee9](https://github.com/sarahs-domain/blueprint-vc/commit/ad6dee9)

### D-22 · 2026-12-28 · Hosted setup through the Supabase Management API, with a revocable token

**Decision:** The migration and seed were applied to the hosted project over HTTPS with a personal access token. The owner stored the token as a network secret in the session environment, so it never appeared in the chat or the repository. The migration is recorded in `supabase_migrations.schema_migrations`, so `supabase db push` treats it as already applied. Auth settings were checked and the site URL was set to the live address. The app uses the public publishable key; the secret service-role key was never retrieved.
**Why:** It keeps secrets out of chat and Git (SPEC §10), and the token can be revoked as soon as setup is done.
**Commit:** [ad6dee9](https://github.com/sarahs-domain/blueprint-vc/commit/ad6dee9)

### D-23 · 2026-12-30 · **Owner request:** furniture symbols chosen by admins, from a fixed set

**Request:** The owner added "Sink" and "Shower" to the catalog and got a box with an X, while the original items had detailed drawings. They asked for a "sketch generator" for any item.
**Options:** (A) more hand-drawn symbols, matched from the name, plus a symbol picker for admins; (B) AI-generated drawings for any name.
**Decision:** A, approved by the owner and added to SPEC FR-05 and §6. The set grew from 17 to 32 drawings, adding bathroom, kitchen, laundry, a crib, bench/ottoman, piano and rug. `furniture.symbol` is null for automatic, or a name the database checks against the fixed list. Unmatched names show an outlined box with initials instead of the X, which on plans reads as "void".
**Why not B:** generated images shown to every user would have to be cleaned of scripts first, the style would not match, and it would add per-item cost plus a dependency on an AI provider that isn't chosen until Phase 6. A fixed list means the database can reject anything else, markup included (tested).
**Evidence:** `src/components/FurnitureSymbol.test.ts` covers name matching, initials, and that the database's allowed list equals the app's. `tests/db/rules.test.ts` covers admin-only changes and the rejection of unknown names.

**Commit:** [ba91199](https://github.com/sarahs-domain/blueprint-vc/commit/ba91199)

### D-24 · 2026-12-30 · Phase 2 (catalog and projects) complete

**Done when (PLAN §5):** AC-02 (server), 09, 11, 12 and 15 pass, and both role flows work.
**Evidence:**
- `npm run test:db`: 19 tests on a real database, including AC-02, 09, 11, 12 and 15 on the server.
- Browser walkthroughs against a real database:
  - User flow, 23 steps: register, create, save, reload, duplicate, delete, privacy between users.
  - Admin flow, 24 steps: add, rename and deactivate categories, including duplicate and blank names; add, edit, search, retire and reactivate items, including size limits. Also: a deactivated category's items leave the user's catalog but stay in saved layouts, which still save; and the "In layouts" count.
- The live site is connected to the hosted database, and the owner's admin account is in use.

**Fixes found on the way:**
- Dialogs moved the cursor back to the first field on every keystroke (found by the owner).
- "Add category" and rename could be sent twice by a double-click or Enter, and the second request answered "already exists".
- The category on/off button had no error message.
- "Duplicate" could make two copies on a fast double-click.

**Not done here:** catalog edits by one admin don't appear in another open browser until reload (no live sync); not required by the SPEC.

**Commit:** [e7476c4](https://github.com/sarahs-domain/blueprint-vc/commit/e7476c4)

### D-25 · 2026-12-30 · **Owner decision:** "Test controls" stay visible on the live site

**Decision:** The account menu keeps the switches that simulate a save failure or an AI failure, in live mode as well ("Test controls").
**Why:** Graders and reviewers can trigger the error, retry and unsaved-changes states themselves, without needing a broken network. They affect only the visitor's own browser session: nothing is sent to the server, and other users aren't affected.

**Commit:** [c620410](https://github.com/sarahs-domain/blueprint-vc/commit/c620410)

### D-26 · 2026-12-30 · Phase 3 (geometry engine) complete

**Done when (PLAN §5):** AC-03 to AC-07 pass as unit tests, including tolerance and rotation.
**Evidence:** `src/lib/geometry.test.ts` (the ACs) and `src/lib/geometry.edge.test.ts`, 26 edge cases:
- Floating-point noise at a shared edge or a wall: `0.1 + 0.2`, and `0.1 + 1.1` in a 1.2 m room.
- A 1 mm overlap is still caught, at the storage precision.
- Corner contact, containment, identical footprints, three-way overlaps.
- Each of the four walls, touching versus crossing by 1 cm.
- All four rotations, with the top-left anchor fixed.
- Rotation creating or clearing an overlap or an out-of-bounds warning.
- Empty and full rooms, fractional room sizes.

Removing the tolerance (EPS = 0) makes both noise tests fail, so they test what they claim.
**Fix found:** an item with a non-finite position or size (NaN) passed every check silently, because every comparison with NaN is false. It's now flagged as out of bounds. The database already rejected such values, so this only hardens the editor against bad local state.
**Note:** the server deliberately doesn't check overlaps or bounds: drafts with warnings can be saved (PLAN decision 7). It validates ranges and structure only.

**Commit:** [c620410](https://github.com/sarahs-domain/blueprint-vc/commit/c620410)

### D-27 · 2026-12-31 · Phase 4 (room editor) complete

**Done when (PLAN §5):** AC-01, 06 and 08 pass, and the editor works on desktop and at 375 px.
**Evidence (browser walkthrough, 28 steps, desktop and a 375 px touch phone, run three times in a row):**
- AC-01: a 4 × 5 m room is drawn at exactly 4:5, with 20.00 m² shown.
- AC-06: rotation swaps the on-plan size, in the panel and in the canvas's screen-reader label, and creates the expected overlap warning.
- AC-08: save, then reload, gives back the identical layout.
- Overlaps are drawn with a hatch pattern and explained in words, not shown by color alone.
- Undo and redo with the keyboard; Shift+arrow moves the focused item 10 cm.
- Unsaved changes: leaving inside the app asks first, and "Stay" keeps you in the editor. Closing or reloading the tab warns too.
- Phone: no sideways scrolling; the furniture sheet opens, closes with Escape and places items; finger drag moves items; rotate and save work; toolbar buttons are at least 32 px.

The existing 42-step walkthrough still passes. These walkthroughs become the committed end-to-end suite in Phase 7.

**Fixes found:**
- On a phone, the "Start with doors and windows" card stayed over the room after furniture was placed and hid it. Placing furniture now counts as choosing to skip.
- The phone's selected-item chip covered the room's width label. It now sits above the toolbar.
- The phone's properties sheet covered the item being edited. The plan now slides up just enough to keep it visible.
- The phone's furniture sheet wasn't a dialog for assistive technology: no dialog role, no focus move, no Escape. It now behaves like the other dialogs.
- A dialog's delayed autofocus could pull the cursor back to the first field if you had already tapped another one. Typing into the second field immediately after opening went wrong 2 times in 30 before the fix and 0 times in 30 after.

**Commit:** [c2d07b9](https://github.com/sarahs-domain/blueprint-vc/commit/c2d07b9)

### D-28 · 2026-12-31 · Phase 5 (Space Analysis) complete

**Done when (PLAN §5):** AC-07 is shown in the UI, and metrics are withheld for invalid layouts.
**Evidence (browser walkthrough, 28 steps, desktop and 375 px phone):**
- AC-07: 2 m² and 1 m² items in a 4 × 5 m room show Floor 20.00 m², Furniture 3.00 m², Free 17.00 m², and a donut announced as "15% of the floor is occupied".
- "Space analysis" saves first. If that save fails, it stays in the editor with the error and keeps the changes (tested with the save-failure test control).
- An overlapping layout keeps the floor area, withholds furniture, free and the donut with the reason, and lists the overlap. "Show me" returns to the editor with that item selected.
- No sideways scrolling on the phone.

**Fixes found:**
- Withheld numbers showed "—", which screen readers read as "dash", or not at all. The tooltip explaining why is often not announced. They now include hidden text: "not available until the placement problems are fixed".
- On phones, "20.00 m²" wrapped onto two lines in the narrow metric boxes. Values now stay on one line, checked from 0.25 m² up to the largest possible room (10000.00 m²).

**Commit:** [b9cdd3c](https://github.com/sarahs-domain/blueprint-vc/commit/b9cdd3c)

### D-29 · 2026-12-31 · **Owner decision:** Gemini for AI recommendations; Phase 6 built

**Decision:** The owner chose Google Gemini over Anthropic Claude. The free tier covers a course project with no card; the trade-off, that free-tier requests may be used by Google, is acceptable because only room measurements are sent. The model defaults to the `gemini-flash-lite-latest` alias and can be changed with the `GEMINI_MODEL` secret without a code change.

**Design:**
- **Edge Function `recommend`:** it signs the caller in, then loads the project through a client that carries the caller's token. Row-level security therefore decides ownership exactly as it does everywhere else, and another person's project reads as "not found". The prompt is built on the server from the saved layout, so the browser sends only a project id.
- **Shared rules:** the function reuses `src/lib/geometry.ts`, so the AI sees the same overlaps, metrics and door-swing results as the editor.
- **Rate limit:** `claim_ai_request()` allows one request every 20 seconds and 10 per hour per user. It's checked after ownership and locked per user, so parallel requests can't slip through. Users can't read or reset it directly.
- **Untrusted text:** catalog names are cleaned and sent inside JSON marked as data. The reply must match a JSON schema. At most 5 suggestions are kept, trimmed in length and shown as plain text.
- **Errors:** every failure (no key, Gemini rate limit, bad key, timeout after 20 s, network, unusable reply) returns a sentence a person can act on, plus Retry. The key goes in a header, never in the URL or the logs.

**Evidence:**
- 11 unit tests (prompt contents and privacy, reply checks).
- 20 database tests running the function's handler against a real local Supabase with a fake Gemini:
  - AC-13 success
  - no personal data sent
  - key placement
  - signed-out, other user's project, malformed requests
  - both rate limits
  - eight failure modes for AC-14
- The function was also run under Deno against the local database: success, rate limit, signed out.
- 12 browser checks of the live-mode page:
  - success, loading, markup shown as text
  - server messages, timeout and Retry, offline
  - the analysis stays usable
  - the test-control switch
- Turning the rate limit off makes exactly its two tests fail.

**Deployed (2026-12-31):**
- The owner saved the key as the `GEMINI_API_KEY` secret in Supabase; the assistant only saw that a secret with that name exists.
- The rate-limit migration was applied through the Management API with a revocable token, as in D-22.
- The function was deployed with `verify_jwt: false`, because it verifies the caller itself (`auth.getUser()` with their token). The gateway's own check would only repeat that, and it can reject the browser's CORS preflight and newer signing keys.
- Checked live without signing in: preflight 204; no token, fake token and public key all 401; GET 405.
- **First real use:** one success, then a Gemini server error, then timeouts at 20 s. The request log showed every call reaching Gemini, so the model was just slow. Changes: one automatic retry on Google 5xx errors; default model switched from the "thinking" Flash alias to `gemini-flash-lite-latest`; Gemini timeout 40 s (browser 60 s); Google's short error code is now logged.

**Commits:** [9814f92](https://github.com/sarahs-domain/blueprint-vc/commit/9814f92), [f097524](https://github.com/sarahs-domain/blueprint-vc/commit/f097524), [8a68642](https://github.com/sarahs-domain/blueprint-vc/commit/8a68642), [969ce6e](https://github.com/sarahs-domain/blueprint-vc/commit/969ce6e)

### D-30 · 2026-12-31 · Phase 7: a committed browser suite with accessibility scans

**Decision:** The browser walkthroughs used during development become a committed Playwright suite in `e2e/` (`npm run test:e2e`), run by CI on every push.
- **What it runs:** the real app in prototype mode, so it needs no database or keys.
- **Where:** Chromium at desktop size and at iPhone SE size (375 px).
- **What it covers:** every user and admin flow and AC-01 to AC-16 in the UI. It also runs axe-core WCAG 2.1 A/AA scans of every screen and its key states, plus keyboard, focus-trap and phone-overflow checks.

**Why:** The scratchpad scripts proved the flows worked, but they weren't in the repository, so they couldn't catch regressions or count as evidence. Prototype mode keeps the suite fast and keyless; the server rules are already covered by `npm run test:db`.

**Accessibility fixes found by the scans** (all WCAG 2.5.3, "label in name": what voice-control users say must match what they see):
- The account button showed initials but was named "Account menu". Its name now starts with the initials.
- The zoom button showed "100%" but was named "Fit room to screen". Its name now includes the percentage.
- The "Analyze" button was named "Space analysis". It's now named "Analyze" at every width.
- Furniture labels shortened to fit (e.g. "Nightsta…") sat inside buttons named with the full name. Labels, initials and badges now live in a separate layer that isn't interactive.

**A false alarm not "fixed":** low-contrast warnings in a dialog came from scanning mid-animation. The scan now waits for animations to finish; at rest the colours pass.

**Commit:** [f8d59c8](https://github.com/sarahs-domain/blueprint-vc/commit/f8d59c8)

### D-31 · 2026-12-31 · Security: release security review and a Content-Security-Policy

**Decision:** Before v1.0 we reviewed security end to end and added a Content-Security-Policy. The results table is in the README.
- **The policy:** scripts, styles and fonts load only from our own site; connections go only to our Supabase project; no plugins, no framing, no foreign forms.
- **No `'unsafe-inline'`:** the build has no inline scripts, and React sets styles through the DOM, which the policy allows.

**Why:** The other headers (HSTS, frame, nosniff, referrer, permissions) were already in place (D-16), but nothing limited what a page could load or send. A CSP is the main browser-side defence if a script injection ever slipped through, for example via a catalog name or an AI reply. Both are already shown only as text.

**How we checked:**
- **CSP:** the whole browser suite ran against the production build served with these exact headers, plus a listener for CSP violations in prototype mode and live mode (against local Supabase). There were none.
- **Live API, signed out:** every table and function refuses.
- **Local database audit:** RLS on every table, no grants to `anon`, a fixed `search_path` on every privileged function.
- **Secret scan:** the whole git history for key and token patterns: none.
- **Dependencies:** `npm audit`: 0 vulnerabilities.

**Accepted:** the trigger helper `touch_updated_at` keeps Postgres's default execute grant. PostgREST never exposes trigger functions, and changing it would need a hosted migration for no real gain.

**Not done:** Supabase's hosted security advisor couldn't be read, because the deployment token had been deleted as planned. It can be checked in the dashboard under Advisors.

**Commit:** [02a3625](https://github.com/sarahs-domain/blueprint-vc/commit/02a3625)
