import { expect, test } from "@playwright/test";

// The pages as the factory opens them: at the seeded Subject's and Exercise's addresses, the same on every start.
const CELL_BIOLOGY = "00000000-0000-4000-8000-000000000004";
const EXPLAIN_DIFFUSION = "00000000-0000-4000-8000-000000000016";
const signIn = (role: string, next: string) => `/__check/sign-in?role=${role}&next=${encodeURIComponent(next)}`;

test("ExerciseEditor opens for the Teacher at the seeded Subject's address", async ({ page }) => {
  const res = await page.goto(signIn("Teacher", `/teacher/catalog/${CELL_BIOLOGY}/exercises/new`));
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("combobox", { name: /^Type/ })).toBeVisible();
});

test("Exercise opens for the Student at the seeded address with the short answer marked by AI", async ({ page }) => {
  const res = await page.goto(signIn("Student", `/catalog/${CELL_BIOLOGY}/exercises/${EXPLAIN_DIFFUSION}`));
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Explain diffusion" })).toBeVisible();
  await expect(page.getByText("Marked by AI").first()).toBeVisible();
});

for (const width of [1280, 390]) {
  test(`Progress: the Period control starts at the left edge, under the heading (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(signIn("Student", "/progress"));
    const heading = await page.getByRole("heading", { name: "Your progress" }).boundingBox();
    const period = await page.getByLabel("Period").boundingBox();
    expect(Math.abs(period!.x - heading!.x)).toBeLessThanOrEqual(2);
  });
}
