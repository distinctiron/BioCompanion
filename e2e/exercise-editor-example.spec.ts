import { test, expect } from "@playwright/test";

// In check mode the ExerciseEditor opens with the route's placeholders left in the address:
// they stand for the seeded Subject and its seeded visualization-based Exercise.
test("ExerciseEditor opens on the placeholder address with the seeded Exercise", async ({ page }) => {
  await page.goto(`/__check/sign-in?role=Teacher&next=${encodeURIComponent("/teacher/catalog/[id]/exercises/[exerciseId]")}`);
  await expect(page.getByRole("heading", { level: 1, name: "Edit exercise: Find the channel" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Marking surface" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Cell Biology" })).toBeVisible();
});

test("ExerciseEditor for a new Exercise opens on the placeholder address", async ({ page }) => {
  await page.goto(`/__check/sign-in?role=Teacher&next=${encodeURIComponent("/teacher/catalog/[id]/exercises/new")}`);
  await expect(page.getByRole("heading", { level: 1, name: "Write exercise" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Cell Biology" })).toBeVisible();
});
