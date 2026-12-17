# blueprint-vc
final project for vibe coding class [tbd]

Blueprint is an interactive 2D interior space planner. See `SPEC.md` for requirements, `docs/PLAN.md` for the implementation plan and `DECISIONS.md` for the decisions log.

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

### Tests

```bash
npm test
```

Runs the geometry unit tests (AC-01, AC-03 to AC-07, AC-16 door clearance).
