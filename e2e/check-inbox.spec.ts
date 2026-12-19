import { test, expect } from "@playwright/test";

/**
 * The server's first request was the check sign-in, a route handler (see playwright.config.ts), so
 * the app was made in a route's bundle. The check inbox, a page, still shows what check mode sent.
 */
test("the check inbox shows the Teacher's setup email even when the server's first request was the check sign-in", async ({ page }) => {
  await page.goto("/login");
  await page.goto("/__check/mail");
  await expect(page.getByRole("heading", { name: "Check mode inbox" })).toBeVisible();
  await expect(page.getByRole("article").filter({ has: page.getByRole("heading", { name: /set up your passkey/i }) }).first()).toBeVisible();
});
