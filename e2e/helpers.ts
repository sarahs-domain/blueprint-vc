import { expect, type Page } from "@playwright/test";

export const DANA = "dana@demo.test";
export const ADMIN = "admin@demo.test";
export const PASSWORD = "demo-password";

/** Furniture on the canvas (doors and windows are buttons too). */
export const furniture = (page: Page) => page.locator('g[role=button]:not([aria-label^="Door"]):not([aria-label^="Window"])');
export const doors = (page: Page) => page.locator('g[role=button][aria-label^="Door"]');

export async function signIn(page: Page, email = DANA) {
  await page.goto("/login");
  await page.fill("#email", email);
  await page.fill("#password", PASSWORD);
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(email === ADMIN ? /\/admin/ : /\/projects/);
}

export async function signOut(page: Page) {
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
}

/** Creates a project and lands in its editor. */
export async function newProject(page: Page, name: string, width: number, length: number) {
  await page.getByRole("button", { name: /New project|Create your first project/ }).first().click();
  await page.fill("#np-name", name);
  await page.fill("#np-w", String(width));
  await page.fill("#np-l", String(length));
  await page.getByRole("button", { name: /Create & open editor/ }).click();
  await expect(page).toHaveURL(/\/edit/);
}

/** Types into a numeric property field and commits it. */
export async function setField(page: Page, id: string, value: string) {
  await page.fill(id, value);
  await page.press(id, "Enter");
}

export async function toggleTestControl(page: Page, name: "Simulate save failures" | "Simulate AI failures") {
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("switch", { name }).click();
  await page.keyboard.press("Escape");
}

/** Fails the test on uncaught errors or console errors. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return () => expect(errors, "console errors").toEqual([]);
}
