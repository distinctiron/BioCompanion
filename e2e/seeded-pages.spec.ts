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

test("Exercise at the seeded address shows the Teacher's decision on the Student's flagged mark", async ({ page }) => {
  const res = await page.goto(signIn("Student", `/catalog/${CELL_BIOLOGY}/exercises/${EXPLAIN_DIFFUSION}`));
  expect(res?.status()).toBe(200);
  const result = page.getByRole("region", { name: "Your result" });
  await expect(result).toContainText("Mark kept");
  await expect(result).toContainText("Half marks stand");
});

for (const width of [1280, 390]) {
  test(`FlaggedAnswers shows the seeded waiting Flag, the list beside the card on a desktop and above it on a phone (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(signIn("Teacher", "/teacher/flagged"));
    const list = page.getByRole("region", { name: "Flagged short answers" });
    await expect(list.getByRole("link", { name: "Explain diffusion" })).toBeVisible();
    await page.getByRole("link", { name: "Explain diffusion" }).click();
    const card = page.getByRole("region", { name: "Explain diffusion" });
    await expect(card).toContainText("Particles spread out from high to low concentration");
    await expect(card).toContainText("I said high to low concentration");
    await expect(card.getByRole("button", { name: "Keep AI mark" })).toBeVisible();
    for (const who of ["Oliver", "Nielsen", "oliver@"]) expect(await page.content()).not.toContain(who);
    const a = (await list.boundingBox())!;
    const b = (await card.boundingBox())!;
    if (width > 720) expect(b.x).toBeGreaterThan(a.x + a.width - 1);
    else {
      expect(Math.abs(b.x - a.x)).toBeLessThanOrEqual(1);
      expect(b.y).toBeGreaterThanOrEqual(a.y + a.height - 1);
      expect(b.x + b.width).toBeLessThanOrEqual(width);
    }
  });
}

for (const width of [1280, 390]) {
  test(`Progress: the Period control starts at the left edge, under the heading (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(signIn("Student", "/progress"));
    const heading = await page.getByRole("heading", { name: "Your progress" }).boundingBox();
    const period = await page.getByLabel("Period").boundingBox();
    expect(Math.abs(period!.x - heading!.x)).toBeLessThanOrEqual(2);
  });
}

// The Draft Lesson the curriculum assistant is seeded to have drafted from Questions, and its Subject (Genetics).
const GENETICS = "00000000-0000-4000-8000-000000000010";
const DIHYBRID_DRAFT = "00000000-0000-4000-8000-000000000035";

for (const width of [1280, 390]) {
  test(`CatalogEditor opens for the Teacher at the seeded Draft by assistant Lesson's address (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const res = await page.goto(signIn("Teacher", `/teacher/catalog/${DIHYBRID_DRAFT}`));
    expect(res?.status()).toBe(200);
    await expect(page).toHaveURL(new RegExp(`/teacher/catalog/${GENETICS}#lesson-${DIHYBRID_DRAFT}$`));
    await expect(page.getByRole("heading", { name: "Edit subject: Genetics", level: 1 })).toBeVisible();
    const draft = page.locator(`#lesson-${DIHYBRID_DRAFT}`);
    await expect(draft).toContainText("Draft by assistant");
    await expect(draft.getByLabel("Lesson title")).toHaveValue("Dihybrid crosses");
    await expect(draft.getByRole("button", { name: "Publish lesson" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test("the seeded Draft by assistant Lesson's address answers 404 to a Student", async ({ page }) => {
  await page.goto(signIn("Student", "/catalog"));
  expect((await page.request.get(`/teacher/catalog/${DIHYBRID_DRAFT}`, { maxRedirects: 0 })).status()).toBe(404);
});
