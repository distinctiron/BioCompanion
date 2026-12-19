import { test, expect } from "@playwright/test";

// At phone width every menu entry, Sign out included, is on screen without scrolling sideways.
for (const [role, path] of [["Teacher", "/teacher/catalog"], ["Student", "/catalog"]] as const) {
  test(`The menu shows every entry at phone width (${role})`, async ({ browser }) => {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 800 } })).newPage();
    await page.goto(`/__check/sign-in?role=${role}&next=${path}`);
    const menu = page.getByRole("navigation", { name: "Menu" });
    const entries = [...(await menu.getByRole("link").all()), menu.getByRole("button", { name: "Sign out" })];
    expect(entries.length).toBeGreaterThan(4);
    for (const entry of entries) {
      await expect(entry).toBeVisible();
      const box = (await entry.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
    }
  });
}
