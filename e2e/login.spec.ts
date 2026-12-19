import { test, expect } from "@playwright/test";

test("Login shows the sign-in form", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
});

test("Forgot password? does not lead to a page that does not exist yet", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("Forgot password?")).toBeVisible();
  await expect(page.locator('a[href="/forgot-password"]')).toHaveCount(0);
});

test("when saving fails, a friendly message with Try again keeps what was typed", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("ana@biology.example");
  await page.getByLabel("Password").fill("not-the-password");
  await page.route("**/sign-in", (route) => route.abort("failed"));
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("Something went wrong");
  await expect(page.getByLabel("Email")).toHaveValue("ana@biology.example");
  await expect(page.getByLabel("Password")).toHaveValue("not-the-password");
  await page.unroute("**/sign-in");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("do not match an account");
});

test("the friendly message comes in the chosen language", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /Language/ }).click();
  await page.getByRole("menuitemradio", { name: "Dansk" }).click();
  await page.getByLabel("E-mail").fill("ana@biology.example");
  await page.route("**/sign-in", (route) => route.fulfill({ status: 503, body: "" }));
  await page.getByRole("button", { name: "Log ind", exact: true }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("Noget gik galt");
  await expect(page.getByRole("button", { name: "Prøv igen" })).toBeVisible();
  await expect(page.getByLabel("E-mail")).toHaveValue("ana@biology.example");
});

test("Login fits a phone screen", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/login");
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(375);
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeInViewport();
});

test("below Teacher accounts, Continue as student leads to the Catalog, and a signed-in Student lands there", async ({ page }) => {
  await page.goto("/login");
  const note = page.getByRole("note").filter({ hasText: "Teacher accounts" });
  const student = page.getByRole("link", { name: "Continue as student" });
  await expect(student).toBeVisible();
  expect((await student.boundingBox())!.y).toBeGreaterThan((await note.boundingBox())!.y);
  await expect(student).toHaveAttribute("href", "/catalog");
  await expect(page.getByRole("link", { name: "Create an account" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Continue as teacher" })).toHaveCount(0);
  await page.goto("/__check/sign-in?role=Student&next=/login");
  await expect(page).toHaveURL(/\/catalog$/);
  await expect(page.getByRole("heading", { name: "Subjects" })).toBeVisible();
});
