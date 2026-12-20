import { test, expect } from "@playwright/test";

// Check mode seeds with fixed ids: the Cell Biology Subject and, in its Membranes Module, a published
// label-the-diagram Exercise (…1003, where the factory opens it) and a published Ordering (…1005), so their pages have the same address every run.
const CELL = "/catalog/00000000-0000-4000-8000-000000000004";
const LABEL = `${CELL}/exercises/00000000-0000-4000-8000-000000001003`;
const ORDERING = `${CELL}/exercises/00000000-0000-4000-8000-000000001005`;

test("The seeded Ordering and label-the-diagram Exercises open from SubjectDetail at their fixed addresses", async ({ page }) => {
  await page.goto(`/__check/sign-in?role=Student&next=${CELL}`);
  const membranes = page.locator("details", { hasText: "Membranes" });
  await membranes.locator("summary").click();
  await expect(membranes.getByRole("link", { name: /Order the steps of spreading/ })).toHaveAttribute("href", ORDERING);
  await expect(membranes.getByRole("link", { name: /Label the membrane/ })).toHaveAttribute("href", LABEL);
  await page.goto(ORDERING);
  await expect(page.getByRole("heading", { name: "Exercise: Order the steps of spreading", level: 1 })).toBeVisible();
  await expect(page.getByRole("combobox")).toHaveCount(3);
  await page.goto(LABEL);
  await expect(page.getByRole("heading", { name: "Exercise: Label the membrane", level: 1 })).toBeVisible();
  const img = page.locator(".spot-board img");
  await expect(img).toBeVisible();
  expect(await img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
});

test("A Student can place every label with the keyboard alone", async ({ page }) => {
  await page.goto(`/__check/sign-in?role=Student&next=${LABEL}`);
  const result = page.getByRole("region", { name: "Your result" });
  // "Crowded side" belongs at (0.2, 0.5), "Membrane wall" at (0.5, 0.5). A label placed by keyboard starts in the middle.
  const crowded = page.getByRole("button", { name: /^Crowded side:/ });
  await crowded.focus();
  await page.keyboard.press("Enter");
  const placed = page.getByRole("button", { name: /^Crowded side: placed/ });
  await expect(placed).toBeFocused();
  for (let n = 0; n < 3; n++) await page.keyboard.press("Shift+ArrowLeft");
  await page.getByRole("button", { name: /^Membrane wall:/ }).focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: /^Membrane wall: placed/ })).toBeFocused();
  await page.getByRole("button", { name: "Check answer" }).press("Enter");
  await expect(result).toContainText("Score: 100%");
});
