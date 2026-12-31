import { expect, test } from "@playwright/test";
import { ADMIN, furniture, signIn, signOut } from "./helpers";

test("admin item form validates input", async ({ page }) => {
  await signIn(page, ADMIN);
  await page.getByRole("button", { name: "Add item" }).click();
  await page.getByRole("button", { name: /^Add item$/ }).last().click();
  await expect(page.getByText("Item name is required.")).toBeVisible();
});

test("admin adds an item with a drawing, and users can place it", async ({ page }) => {
  await signIn(page, ADMIN);
  await page.getByRole("button", { name: "Add item" }).click();
  await page.fill("#fi-name", "Corner sink");
  await page.fill("#fi-w", "60");
  await page.fill("#fi-l", "45");
  await page.getByRole("dialog").getByRole("combobox", { name: "Category", exact: true }).selectOption({ label: "Storage" });
  await page.getByRole("combobox", { name: "Symbol" }).selectOption({ label: "Bathroom sink" });
  await page.getByRole("button", { name: /^Add item$/ }).last().click();
  await expect(page.getByText("Corner sink").first()).toBeVisible();
  await signOut(page);
  await signIn(page);
  await page.goto("/projects/p-living/edit");
  await expect(page.getByRole("button", { name: /^Corner sink 60 × 45 cm/ })).toBeVisible();
});

test("AC-12: a retired item leaves the catalog but stays in existing layouts", async ({ page }) => {
  await signIn(page);
  await page.goto("/projects/p-office/edit");
  const placed = await furniture(page).count();
  await signOut(page);
  await signIn(page, ADMIN);
  await page.getByRole("button", { name: "Retire Desk" }).first().click();
  await page.getByRole("button", { name: "Retire item" }).click();
  await expect(page.getByText("“Desk” retired")).toBeVisible();
  await signOut(page);
  await signIn(page);
  await page.goto("/projects/p-office/edit");
  await expect(furniture(page)).toHaveCount(placed);
  await expect(page.getByRole("button", { name: /^Desk 140/ })).toHaveCount(0);
});

test("admin manages categories", async ({ page }) => {
  await signIn(page, ADMIN);
  await page.getByRole("radio", { name: /Categories/ }).click();
  await page.getByRole("textbox", { name: /New category/ }).fill("Bathroom");
  await page.getByRole("button", { name: /Add category/ }).click();
  await expect(page.getByText("Bathroom").first()).toBeVisible();
});
