# AI disclosure

How AI was used to build Blueprint, and inside it. Required by SPEC §14.

## 1. Tools used and their purposes

| Tool | Used for |
| --- | --- |
| **Claude Code** (Anthropic), an AI coding assistant | Proposing the stack and phase plan; writing most of the application code, database migrations, tests and documentation drafts; running tests and browser checks; preparing commits and pull requests. It worked on a branch; every change reached `main` through a pull request that a team member reviewed and merged. |
| **Google Gemini API** | A feature of the app, not a development tool: it writes the layout suggestions on the analysis page (DECISIONS D-29). |
| **ChatGPT** (OpenAI) | Helping us turn our requirements into a clear, well-structured specification (`SPEC.md`), which Claude Code then based its work on. |

## 2. AI-generated portions

Most of the code in this repository was first written by the AI assistant from our specification, wireframes and instructions:

- **Frontend** (`src/`): all screens, the editor canvas and its interactions, the furniture drawings, the shared UI components, the stores.
- **Geometry rules** (`src/lib/geometry.ts`), implementing the conventions in SPEC §7.
- **Database** (`supabase/migrations/`): schema, row-level security policies, the `save_project`, `duplicate_project` and `claim_ai_request` functions, and the seed catalog.
- **AI Edge Function** (`supabase/functions/recommend/`): prompt building, the Gemini call and reply checks.
- **Tests**: unit tests, database tests, and the Playwright browser and accessibility suite.
- **Documentation drafts**: README, PLAN, most DECISIONS entries, and this file's first draft.

The **requirements** in the specification are the team's own; ChatGPT helped us write them up as `SPEC.md`. The **wireframes** and **reference images** are also the team's own. Changes to the specification were made only after we approved them, and they're marked with dates.

## 3. Human changes and decisions

We directed the work, reviewed it, and decided everything that affected scope, design or security:

- **Plan approval:** we reviewed the proposed stack and plan before any code was written, then approved each phase before it started (D-01, D-02, D-14, D-19).
- **Scope and design decisions:** doors and windows added to the scope (D-10); the visual identity (D-11); keeping test controls visible on the live site (D-25); choosing Gemini as the AI provider (D-29).
- **Features we asked for after testing:** proper drawings for items like sinks and showers, and an admin symbol picker (D-23).
- **Bugs we found by using the app:** dialog fields jumping back to the first field after each keystroke; plain boxes drawn for items like sinks and showers; AI requests failing on refresh, then timing out. Each was reported by us, then fixed and covered by a test.
- **AI proposals we rejected or revised:** wheel panning changed to wheel zoom (D-07); a calmer, plain-language analysis page (D-08); a "tight walkway" warning for a 5 cm gap rejected (D-09); oxlint instead of ESLint (D-15); connecting accounts and data together (D-21).
- **Security and secrets:** we created and entered every key and token ourselves, in Supabase, Vercel or the environment settings, never in the chat or the code. We deleted the deployment tokens after use, and we promote administrators ourselves.

## 4. Verification

We didn't accept generated code on trust:

- **Automated tests:**
  - 86 unit tests (`npm test`)
  - 43 database tests against a real local Supabase (`npm run test:db`)
  - 41 browser tests with accessibility scans (`npm run test:e2e`)

  All of them run on GitHub for every pull request. Together they cover all 16 acceptance criteria in SPEC §9.
- **Tests that test the tests:** several checks were deliberately broken to confirm the right test fails, for example:
  - weakening a security policy;
  - setting the geometry tolerance to zero;
  - turning off the AI rate limit;
  - restoring the old dialog code.
- **Manual testing:** we tested every feature by hand. As users, we made rooms and placed items out of bounds to check the live warnings. As admins, we added new furniture to the catalog. Along the way we caught bugs, such as dialogs moving the cursor in a way that got in the way of normal typing.
- **Security review:** see the README. It covers row-level security probes against the live API, a secret scan of the whole git history, `npm audit`, the Content-Security-Policy and the Supabase settings.
- **Reading the code:** SPEC §13 requires both of us to understand the whole codebase. Each of us read and reviewed the pull requests for our own area, and we walked through each other's code together.

## 5. Known limitations

- **AI suggestions can be wrong.** They're advice built from measurements only, and they never change a layout. The app says so next to them.
- **Free tier:** Gemini's free tier can be slow or busy. Its requests may be used by Google to improve its models, which is why only room measurements are sent.
- **Test coverage:** generated code can have bugs the tests don't cover. The project's limitations are listed in the README.

## 6. External sources

- **Libraries:** React, React Router, Vite, Tailwind CSS, TypeScript, Supabase JS, lucide-react icons (ISC), Playwright (Apache-2.0), axe-core (MPL-2.0), Vitest and oxlint. Each is used under its own license; see `package.json`.
- **Fonts:** Inter and Instrument Serif, both SIL Open Font License, bundled through Fontsource.
- **Services:** Supabase (database, auth, Edge Functions), Vercel (hosting), Google Gemini API.
- **Design inspiration only (no assets copied):** [Floorplanner](https://floorplanner.com/) and [RoomSketcher](https://www.roomsketcher.com/), as named in SPEC §11, plus the reference images in `docs/references/`.
- **Data:** all demo data (people, projects, catalog) is synthetic.

## 7. Joint responsibility declaration

We, the authors, declare that:

- we reviewed the AI-assisted work in this repository and understand how it works;
- we take joint responsibility for its correctness, security and honesty, including the parts first written by AI;
- this disclosure accurately describes how AI was used.

| Name | Date |
| --- | --- |
| Sarah Abusalah | 2026-12-31 |
| Rahaf Tannous | 2026-12-31 |
