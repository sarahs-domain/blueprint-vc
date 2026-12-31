import { expect, test } from "@playwright/test";
import { ADMIN, PASSWORD, signIn, signOut, watchErrors } from "./helpers";

test("sign-in form explains what's wrong", async ({ page }) => {
  await page.goto("/login");
  await page.click("button[type=submit]");
  await expect(page.getByText("Email is required.")).toBeVisible();
  await page.getByRole("radio", { name: "Create account" }).click();
  await page.fill("#name", "Test Person");
  await page.fill("#email", "bad");
  await page.fill("#password", "short");
  await page.click("button[type=submit]");
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Password must be at least 8 characters.")).toBeVisible();
});

test("register, see an empty project list, sign out and back in", async ({ page }) => {
  const noErrors = watchErrors(page);
  await page.goto("/login?mode=register");
  await page.fill("#name", "Rita Lane");
  await page.fill("#email", "rita@demo.test");
  await page.fill("#password", "longenough");
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/\/projects/);
  await expect(page.getByText("Welcome back, Rita")).toBeVisible();
  await expect(page.getByText("No projects yet")).toBeVisible();
  await signOut(page);
  await page.fill("#email", "rita@demo.test");
  await page.fill("#password", "longenough");
  await page.click("button[type=submit]");
  await expect(page.getByText("Welcome back, Rita")).toBeVisible();
  noErrors();
});

test("signed-out visitors are sent to sign-in, then back where they were going", async ({ page }) => {
  await page.goto("/projects/p-living/edit");
  await expect(page).toHaveURL(/\/login/);
  await page.fill("#email", "dana@demo.test");
  await page.fill("#password", PASSWORD);
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/\/projects\/p-living\/edit/);
});

test("roles: admins land in the catalog, users can't open it", async ({ page }) => {
  await signIn(page, ADMIN);
  await expect(page.getByRole("heading", { name: "Furniture catalog" })).toBeVisible();
  await signOut(page);
  await signIn(page);
  await page.goto("/admin/catalog");
  await expect(page.getByText("Administrators only")).toBeVisible();
});

test("AC-10: another person's project reads as not found", async ({ page }) => {
  await signIn(page);
  for (const path of ["/projects/p-omar/edit", "/projects/p-omar/analysis"]) {
    await page.goto(path);
    await expect(page.getByText("Project not found")).toBeVisible();
    await expect(page.getByText("Studio flat")).toHaveCount(0);
  }
});
