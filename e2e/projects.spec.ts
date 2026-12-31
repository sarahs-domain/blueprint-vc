import { expect, test } from "@playwright/test";
import { furniture, newProject, signIn } from "./helpers";

test.beforeEach(async ({ page }) => signIn(page));

test("AC-02 and AC-01: invalid sizes are rejected; a 4 × 5 m room is 20 m²", async ({ page }) => {
  await page.getByRole("button", { name: /New project/ }).first().click();
  await page.fill("#np-name", "Studio");
  await page.fill("#np-w", "0");
  await page.fill("#np-l", "-3");
  await page.getByRole("button", { name: /Create & open editor/ }).click();
  await expect(page.getByText("Width must be greater than zero.")).toBeVisible();
  await expect(page.getByText("Length must be greater than zero.")).toBeVisible();
  await page.fill("#np-w", "4");
  await page.fill("#np-l", "5");
  await page.getByRole("button", { name: /Create & open editor/ }).click();
  await expect(page).toHaveURL(/\/edit/);
  await expect(page.getByText("20.00 m²").first()).toBeVisible();
  // the room is drawn in proportion: 4 wide, 5 long
  const room = await page.locator("[data-room]").boundingBox();
  expect(room!.height / room!.width).toBeCloseTo(5 / 4, 1);
});

test("AC-09: a duplicate starts identical and changes independently", async ({ page }) => {
  await page.getByRole("button", { name: "More actions for Living room" }).click();
  await page.getByRole("menuitem", { name: "Duplicate" }).click();
  await expect(page.getByRole("link", { name: /Open Living room \(copy\)/ })).toBeVisible();
  await page.getByRole("link", { name: /Open Living room \(copy\)/ }).click();
  await expect(furniture(page).first()).toBeVisible();
  const count = await furniture(page).count();
  await furniture(page).first().click();
  await page.keyboard.press("Delete");
  await page.getByRole("button", { name: /^Save/ }).click();
  await expect(page.getByText(/Saved/).first()).toBeVisible();
  await page.goto("/projects/p-living/edit");
  await expect(furniture(page)).toHaveCount(count);
  await page.goto("/projects");
  await expect(page.getByRole("link", { name: /Open Living room \(copy\)/ })).toBeVisible();
});

test("AC-15: deleting asks first and leaves other projects alone", async ({ page }) => {
  await page.getByRole("button", { name: "More actions for Bedroom" }).click();
  await page.getByRole("menuitem", { name: "Delete…" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("link", { name: /Open Bedroom/ })).toBeVisible();
  await page.getByRole("button", { name: "More actions for Bedroom" }).click();
  await page.getByRole("menuitem", { name: "Delete…" }).click();
  await page.getByRole("button", { name: "Delete project" }).click();
  await expect(page.getByRole("link", { name: /Open Bedroom/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Open Living room/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Open Home office/ })).toBeVisible();
});

test("a new project appears in the list", async ({ page }) => {
  await newProject(page, "Nursery", 3, 3.5);
  await page.getByRole("button", { name: "Back to my projects" }).click();
  await expect(page.getByRole("link", { name: /Open Nursery/ })).toBeVisible();
});
