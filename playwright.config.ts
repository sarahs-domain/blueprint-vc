import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests of the real app in prototype mode (in-memory demo data, no backend or keys),
 * so they run anywhere, including CI. Server rules are covered by `npm run test:db`.
 * Run with `npm run test:e2e`.
 */
const PORT = 4173;
/** Set E2E_BASE_URL to test an already-running build instead (e.g. dist/ served with the vercel.json headers). */
const external = process.env.E2E_BASE_URL;
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: external ?? `http://localhost:${PORT}`, trace: "off" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, testIgnore: /mobile\.spec/ },
    { name: "phone", use: { ...devices["iPhone SE"], defaultBrowserType: "chromium" }, testMatch: /(mobile|a11y)\.spec/ },
  ],
  webServer: external ? undefined : {
    command: `npx vite --port ${PORT} --strictPort`,
    port: PORT,
    reuseExistingServer: !process.env.CI,
    // Empty Supabase settings force prototype mode even if a developer has .env.local.
    env: { VITE_SUPABASE_URL: "", VITE_SUPABASE_ANON_KEY: "" },
  },
});
