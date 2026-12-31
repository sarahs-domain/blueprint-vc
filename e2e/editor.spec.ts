import { expect, test, type Page } from "@playwright/test";
import { doors, furniture, newProject, setField, signIn, toggleTestControl, watchErrors } from "./helpers";

async function roomWithDesk(page: Page, withDoor = false) {
  await signIn(page);
  await newProject(page, "Test room", 4, 5);
  if (withDoor) await page.getByRole("button", { name: "Add door" }).first().click();
  await page.getByRole("button", { name: /^Desk 140 × 70 cm/ }).click();
  await expect(page.locator("#it-x")).toBeVisible();
}

test("add, drag, undo and redo", async ({ page }) => {
  const noErrors = watchErrors(page);
  await roomWithDesk(page);
  await expect(page.getByText("Unsaved changes").first()).toBeVisible();
  const before = await page.inputValue("#it-x");
  const box = (await furniture(page).first().boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2 + 60, { steps: 8 });
  await page.mouse.up();
  const after = await page.inputValue("#it-x");
  expect(after).not.toBe(before);
  await page.keyboard.press("Control+z");
  await expect(page.locator("#it-x")).toHaveValue(before);
  await page.keyboard.press("Control+Shift+z");
  await expect(page.locator("#it-x")).toHaveValue(after);
  noErrors();
});

test("AC-03 and AC-04: overlapping items are flagged, touching ones aren't", async ({ page }) => {
  await roomWithDesk(page);
  await setField(page, "#it-w", "1"); // 1 × 0.7 m desk at (0, 0) after the next lines
  await setField(page, "#it-l", "1");
  await setField(page, "#it-x", "0");
  await setField(page, "#it-y", "0");
  await page.keyboard.press("Control+d"); // the copy is selected
  await setField(page, "#it-x", "0.5");
  await setField(page, "#it-y", "0.5");
  await expect(page.getByText(/Desk 1 and Desk 2 overlap/).first()).toBeVisible();
  await setField(page, "#it-x", "1");
  await setField(page, "#it-y", "0");
  await expect(page.getByText(/overlap/)).toHaveCount(0);
  await expect(page.getByText("Layout OK").first()).toBeVisible();
});

test("AC-05 and AC-06: out of the room, fixed by rotating", async ({ page }) => {
  await roomWithDesk(page);
  await setField(page, "#it-x", "3");
  await setField(page, "#it-y", "0");
  await expect(page.getByText(/Desk pokes 40 cm through the right wall/).first()).toBeVisible();
  await furniture(page).first().click();
  await page.keyboard.press("r");
  await expect(page.getByText("On plan: 0.70 × 1.40 m (rotated)")).toBeVisible();
  await expect(page.getByText(/through the right wall/)).toHaveCount(0);
});

test("'Move inside' fixes an item outside the room", async ({ page }) => {
  await roomWithDesk(page);
  await setField(page, "#it-x", "3");
  await page.getByRole("button", { name: "Move inside" }).click();
  await expect(page.locator("#it-x")).toHaveValue("2.60");
});

test("item sizes are validated", async ({ page }) => {
  await roomWithDesk(page);
  await setField(page, "#it-w", "0");
  await expect(page.getByText("Width must be greater than zero.").first()).toBeVisible();
});

test("AC-16: a door's swing area gives a heads-up but keeps the layout valid", async ({ page }) => {
  await signIn(page);
  await newProject(page, "Door room", 4, 5);
  await page.getByRole("button", { name: "Add door" }).first().click();
  await expect(doors(page)).toHaveCount(1);
  await setField(page, "#op-w", "0.9");
  await setField(page, "#op-o", "1.5");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /^Armchair/ }).first().click();
  await setField(page, "#it-w", "1");
  await setField(page, "#it-l", "1");
  await setField(page, "#it-x", "1.5");
  await setField(page, "#it-y", "4");
  await expect(page.getByText(/Armchair is in the way of the door/).first()).toBeVisible();
  await expect(page.getByText(/to fix/)).toHaveCount(0); // advisory only: the layout stays valid
  await setField(page, "#it-y", "3.1"); // touching the swing edge is fine
  await expect(page.getByText(/in the way of the door/)).toHaveCount(0);
});

test("AC-08: save, reload, everything comes back", async ({ page }) => {
  await roomWithDesk(page, true);
  await setField(page, "#it-x", "1.25");
  await setField(page, "#it-y", "2.5");
  await page.keyboard.press("r");
  await page.getByRole("button", { name: /^Save/ }).click();
  await expect(page.getByText(/Saved/).first()).toBeVisible();
  await page.reload();
  await expect(furniture(page)).toHaveCount(1);
  await expect(doors(page)).toHaveCount(1);
  await furniture(page).first().click();
  await expect(page.locator("#it-x")).toHaveValue("1.25");
  await expect(page.locator("#it-y")).toHaveValue("2.50");
  await expect(page.getByText("On plan: 0.70 × 1.40 m (rotated)")).toBeVisible();
});

test("a failed save keeps the work, and leaving asks first", async ({ page }) => {
  await roomWithDesk(page);
  await toggleTestControl(page, "Simulate save failures");
  await page.getByRole("button", { name: /^Save/ }).click();
  await expect(page.getByText("Save failed").first()).toBeVisible();
  await expect(page.getByText("Unsaved changes").first()).toBeVisible();
  await page.getByRole("button", { name: "Back to my projects" }).click();
  await expect(page.getByText("You have unsaved changes")).toBeVisible();
  await page.getByRole("button", { name: "Stay" }).click();
  await expect(page).toHaveURL(/\/edit/);
});

test("keyboard: arrow keys move the selected item", async ({ page }) => {
  await roomWithDesk(page);
  await setField(page, "#it-x", "1");
  await furniture(page).first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#it-x")).not.toHaveValue("1.00");
});
