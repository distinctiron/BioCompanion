import { test, expect } from "@playwright/test";

test("a seeded Student signs in and lands on the Catalog, with the student menu and the Assistant apart", async ({ page }) => {
  await page.goto("/__check/sign-in?role=Student");
  await expect(page).toHaveURL(/\/catalog$/);
  await expect(page.getByRole("heading", { name: "Subjects" })).toBeVisible();
  const menu = page.getByRole("navigation", { name: "Menu" });
  for (const item of ["Catalog", "Progress", "My questions", "My account", "Sign out"]) {
    await expect(menu.getByRole("link", { name: item }).or(menu.getByRole("button", { name: item }))).toBeVisible();
  }
  const assistant = page.getByRole("button", { name: "Assistant" });
  await expect(assistant).toBeVisible();
  await expect(menu.getByRole("button", { name: "Assistant" })).toHaveCount(0);
  // pinned to the bottom of the viewport
  const box = (await assistant.boundingBox())!;
  const vh = page.viewportSize()!.height;
  expect(box.y + box.height).toBeGreaterThan(vh - 80);
});

test("the seeded Teacher signs in and lands on the catalog editor, with the teacher menu", async ({ page }) => {
  await page.goto("/__check/sign-in?role=Teacher");
  await expect(page).toHaveURL(/\/teacher\/catalog$/);
  const menu = page.getByRole("navigation", { name: "Menu" });
  for (const item of ["Catalog", "Media", "Question queue", "Class progress", "Flagged answers", "Sign out"]) {
    await expect(menu.getByRole("link", { name: item }).or(menu.getByRole("button", { name: item }))).toBeVisible();
  }
  await expect(page.getByRole("button", { name: "Assistant" })).toHaveCount(0);
});

test("the teacher menu shows how many Flags are waiting beside Flagged answers, on every teacher page", async ({ page }) => {
  for (const path of ["/teacher/catalog", "/teacher/progress"]) {
    await page.goto(`/__check/sign-in?role=Teacher&next=${path}`);
    const flagged = page.getByRole("navigation", { name: "Menu" }).getByRole("link", { name: /Flagged answers/ });
    // Nothing is flagged in the seeded data yet: the count reads 0 until a Student flags a mark.
    await expect(flagged.getByTestId("flags-waiting")).toHaveText("0");
  }
});

test("signing out leads back to Login", async ({ page }) => {
  await page.goto("/__check/sign-in?role=Student");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/catalog");
  await expect(page).toHaveURL(/\/login/);
});

test("opening Sign out by its address signs out and leads to Login", async ({ page }) => {
  await page.goto("/__check/sign-in?role=Student");
  await expect(page).toHaveURL(/\/catalog$/);
  await page.goto("/sign-out");
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/catalog");
  await expect(page).toHaveURL(/\/login/);
});

test("every page loads the factory's script in check mode", async ({ page, request }) => {
  await page.goto("/login");
  await expect(page.locator('body > script[src="/__factory/overlay.js"]')).toHaveCount(1);
  const res = await request.get("/__factory/overlay.js");
  expect(res.headers()["content-type"]).toMatch(/text\/javascript/);
  expect(res.headers()["x-frame-options"]).toBeUndefined();
});

test("the seeded Teacher signed in by the check sign-in lands on the page asked for, Passkeys", async ({ page }) => {
  await page.goto("/__check/sign-in?role=Teacher&next=/teacher/passkeys");
  await expect(page).toHaveURL(/\/teacher\/passkeys$/);
  await expect(page.getByRole("heading", { name: "Passkeys", level: 1 })).toBeVisible();
});

// The factory looks at the pages by the machine's number, not by "localhost": the sign-in must
// lead on at the address it was asked at, or the session cookie is left behind on the other name.
test("signing in at the machine's numeric address keeps the session", async ({ page, baseURL }) => {
  const byNumber = baseURL!.replace("localhost", "127.0.0.1");
  await page.goto(`${byNumber}/__check/sign-in?role=Student&next=/catalog`);
  await expect(page).toHaveURL(`${byNumber}/catalog`);
  await expect(page.getByRole("heading", { name: "Subjects" })).toBeVisible();
  await page.goto(`${byNumber}/__check/sign-in?role=Teacher&next=/teacher/catalog`);
  await expect(page).toHaveURL(`${byNumber}/teacher/catalog`);
  // what a form leads on to stays there too
  await page.getByLabel("Title").first().fill("Mycology");
  await page.getByRole("button", { name: "Create subject" }).click();
  await expect(page).toHaveURL(new RegExp(`^${byNumber}/teacher/catalog/[^/]+$`));
  await expect(page.getByRole("heading", { name: "Edit subject: Mycology" })).toBeVisible();
});

test("a signed-in page finishes loading: the menu leaves no request open, for either role", async ({ browser }) => {
  // The menu links to pages that are not built yet; fetching them ahead must not keep the page loading.
  for (const role of ["Student", "Teacher"]) {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`/__check/sign-in?role=${role}`);
    await page.waitForLoadState("networkidle", { timeout: 5_000 });
    await page.context().close();
  }
});
