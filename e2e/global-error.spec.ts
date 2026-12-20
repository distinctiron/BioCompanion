import { test, expect } from "@playwright/test";

// In check mode /__check/global-error makes the shared layout fail, so the page that stands in for it shows.
test("When the shared layout fails, the error page says so, offers Try again and a way back to the start", async ({ page }) => {
  await page.goto("/__check/global-error");
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Something went wrong");
  await expect(alert.getByRole("button", { name: "Try again" })).toBeVisible();
  const back = page.getByRole("link", { name: "Go to the start page" });
  await expect(back).toHaveAttribute("href", "/");
  // It is styled by the design tokens: the app's font, not the browser's default.
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain("Outfit");
  await back.click();
  await expect(page).not.toHaveURL(/global-error/);
});

// The browser renders that page alone (the server sends only an empty shell), so it asks the app for the factory's script itself.
test("In check mode the error page that stands in for the layout loads the factory's script at the end of its body", async ({ page }) => {
  await page.goto("/__check/global-error");
  await expect(page.getByRole("alert")).toContainText("Something went wrong");
  await expect(page.locator('body > script[src="/__factory/overlay.js"]:last-child')).toHaveCount(1);
});
