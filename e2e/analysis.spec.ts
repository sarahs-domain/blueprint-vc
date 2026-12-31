import { expect, test } from "@playwright/test";
import { newProject, setField, signIn, toggleTestControl } from "./helpers";

test("AC-07: 2 m² + 1 m² in a 20 m² room is 3 m² used, 17 m² free, 15%", async ({ page }) => {
  await signIn(page);
  await newProject(page, "Metrics", 4, 5);
  await page.getByRole("button", { name: /^Desk 140 × 70 cm/ }).click();
  await setField(page, "#it-w", "2");
  await setField(page, "#it-l", "1");
  await setField(page, "#it-x", "0");
  await setField(page, "#it-y", "0");
  await page.getByRole("button", { name: /^Desk 140 × 70 cm/ }).click();
  await setField(page, "#it-w", "1");
  await setField(page, "#it-l", "1");
  await setField(page, "#it-x", "2");
  await setField(page, "#it-y", "0");
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(page).toHaveURL(/\/analysis/);
  await expect(page.getByText("20.00 m²").first()).toBeVisible();
  await expect(page.getByText("3.00 m²").first()).toBeVisible();
  await expect(page.getByText("17.00 m²").first()).toBeVisible();
  await expect(page.getByText("15%").first()).toBeVisible();
});

test("an invalid layout withholds the numbers and links back to the problem", async ({ page }) => {
  await signIn(page);
  await page.goto("/projects/p-bedroom/edit");
  await page.locator('g[role=button]:not([aria-label^="Door"]):not([aria-label^="Window"])').first().click();
  await setField(page, "#it-x", "20");
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(page.getByText(/Almost there: \d+ things? to fix/)).toBeVisible();
  await expect(page.getByText("after fixes").first()).toBeVisible();
  await page.getByRole("link", { name: /Show me/ }).first().click();
  await expect(page).toHaveURL(/\/edit\?select=/);
  await expect(page.locator("#it-x")).toBeVisible();
});

test("AC-13 (prototype): recommendations load, without changing the numbers", async ({ page }) => {
  await signIn(page);
  await page.goto("/projects/p-living/analysis");
  const metrics = page.locator("dl").first();
  await expect(metrics).toContainText("m²");
  const before = await metrics.innerText();
  await page.getByRole("button", { name: "Get recommendations" }).click();
  await expect(page.getByText("Analysing your layout")).toBeVisible();
  await expect(page.getByRole("button", { name: /Refresh/ })).toBeVisible({ timeout: 10_000 });
  expect(await metrics.innerText()).toBe(before);
});

test("AC-14: an AI failure is clear and retryable; the analysis still works", async ({ page }) => {
  await signIn(page);
  await page.goto("/projects/p-living/analysis");
  await toggleTestControl(page, "Simulate AI failures");
  await page.getByRole("button", { name: "Get recommendations" }).click();
  await expect(page.getByText("Couldn't get recommendations.")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("button", { name: /Retry/ })).toBeVisible();
  await expect(page.getByText(/m²/).first()).toBeVisible();
  await toggleTestControl(page, "Simulate AI failures");
  await page.getByRole("button", { name: /Retry/ }).click({ timeout: 15_000 });
  await expect(page.getByText("Couldn't get recommendations.")).toHaveCount(0, { timeout: 10_000 });
});
