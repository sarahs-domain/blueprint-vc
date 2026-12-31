import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ADMIN, signIn } from "./helpers";

/** WCAG 2.1 A and AA rules, checked by axe-core on each screen and its key states. */
async function scan(page: Page, label: string) {
  await page.waitForLoadState("networkidle");
  // Let entrance animations finish: mid-fade colours would be measured as low contrast.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const summary = violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n    ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join("\n    ")}`);
  expect(summary, `${label} accessibility problems`).toEqual([]);
}

test("sign-in and registration", async ({ page }) => {
  await page.goto("/login");
  await scan(page, "sign-in");
  await page.click("button[type=submit]"); // with errors shown
  await scan(page, "sign-in with errors");
  await page.goto("/login?mode=register");
  await scan(page, "register");
});

test("projects, new-project dialog, editor, analysis", async ({ page }) => {
  await signIn(page);
  await scan(page, "projects");
  await page.getByRole("button", { name: /New project/ }).first().click();
  await scan(page, "new project dialog");
  await page.keyboard.press("Escape");
  await page.goto("/projects/p-bedroom/edit");
  await scan(page, "editor");
  await page.goto("/projects/p-bedroom/analysis");
  await scan(page, "analysis");
  await page.getByRole("button", { name: "Get recommendations" }).click();
  await expect(page.getByRole("button", { name: /Refresh/ })).toBeVisible({ timeout: 10_000 });
  await scan(page, "analysis with recommendations");
});

test("admin catalog", async ({ page }) => {
  await signIn(page, ADMIN);
  await scan(page, "admin catalog");
  await page.getByRole("radio", { name: /Categories/ }).click();
  await scan(page, "admin categories");
  await page.getByRole("radio", { name: /Items/ }).click();
  await page.getByRole("button", { name: "Add item" }).click();
  await scan(page, "add item dialog");
});

test("not found and access denied pages", async ({ page }) => {
  await signIn(page);
  await page.goto("/projects/p-omar/edit");
  await scan(page, "project not found");
  await page.goto("/admin/catalog");
  await scan(page, "administrators only");
});

test("keyboard: sign in without a mouse, focus visible", async ({ page }) => {
  await page.goto("/login");
  await page.locator("#email").focus();
  await page.keyboard.type("dana@demo.test");
  await page.keyboard.press("Tab");
  await page.keyboard.type("demo-password");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/projects/);
  await page.keyboard.press("Tab");
  const outline = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const s = getComputedStyle(el);
    return { tag: el.tagName, ring: s.outlineStyle !== "none" || s.boxShadow !== "none" };
  });
  expect(outline.ring, `focused ${outline.tag} shows a focus ring`).toBe(true);
});

test("dialogs trap focus and return it on close", async ({ page }) => {
  await signIn(page);
  const opener = page.getByRole("button", { name: /New project/ }).first();
  await opener.click();
  const dialog = page.getByRole("dialog");
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});
