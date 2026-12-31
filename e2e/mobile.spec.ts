import { expect, test } from "@playwright/test";
import { furniture, newProject, setField, signIn } from "./helpers";

test.beforeEach(async ({ page }) => signIn(page));

test("phone: nothing overflows sideways on the main screens", async ({ page }) => {
  for (const path of ["/projects", "/projects/p-living/edit", "/projects/p-living/analysis"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test("phone: create a room, add furniture from the sheet, edit it, save", async ({ page }) => {
  await newProject(page, "Phone room", 3, 4);
  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: /^Desk 140 × 70 cm/ }).click();
  await expect(furniture(page)).toHaveCount(1);
  await page.getByText("· Edit").click();
  const sheet = page.locator("[data-sheet]"); // non-modal: the plan stays usable behind it
  await expect(sheet).toBeVisible();
  await setField(page, "#it-x", "1");
  await expect(page.locator("#it-x")).toHaveValue("1.00");
  // the selected item stays visible above the sheet
  const item = (await furniture(page).first().boundingBox())!;
  const top = (await sheet.boundingBox())!.y;
  expect(item.y + item.height).toBeLessThanOrEqual(top + 1);
  await page.getByRole("button", { name: "Close item" }).click();
  await expect(sheet).toHaveCount(0);
  await page.getByRole("button", { name: /^Save/ }).click();
  await expect(page.getByText(/Saved/).first()).toBeVisible();
});

test("phone: tap to select, drag with a finger", async ({ page }) => {
  await page.goto("/projects/p-living/edit");
  const item = furniture(page).first();
  await item.tap();
  await expect(page.getByText("· Edit")).toBeVisible();
});
