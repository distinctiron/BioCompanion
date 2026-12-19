import { test, expect } from "@playwright/test";

test("a Student switches the labels to Dansk and they change at once, and stay", async ({ page }) => {
  await page.goto("/__check/sign-in?role=Student");
  const menu = page.getByRole("navigation", { name: "Menu" });
  await expect(menu.getByRole("link", { name: "Progress" })).toBeVisible();
  await page.getByRole("button", { name: /Language/ }).click();
  await page.getByRole("menuitemradio", { name: "Dansk" }).click();
  await expect(page.getByRole("navigation", { name: "Menu" }).getByRole("link", { name: "Fremskridt" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Fag" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Assistent" })).toBeVisible();
  await expect(page.getByRole("menuitemradio")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Log ud" })).toBeVisible();
  // and back
  await page.getByRole("button", { name: /Sprog/ }).click();
  await page.getByRole("menuitemradio", { name: "English" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
});

test("the Teacher chooses Dansk for their own pages", async ({ page }) => {
  await page.goto("/__check/sign-in?role=Teacher");
  await page.getByRole("button", { name: /Language/ }).click();
  await page.getByRole("menuitemradio", { name: "Dansk" }).click();
  await expect(page.getByRole("link", { name: "Markerede svar" })).toBeVisible();
  await page.getByRole("button", { name: /Sprog/ }).click();
  await page.getByRole("menuitemradio", { name: "English" }).click();
  await expect(page.getByRole("link", { name: "Flagged answers" })).toBeVisible();
});

test("Login switches to Dansk before anyone signs in", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /Language/ }).click();
  await page.getByRole("menuitemradio", { name: "Dansk" }).click();
  await expect(page.getByRole("heading", { name: "Velkommen tilbage" })).toBeVisible();
  await expect(page.getByLabel("Adgangskode")).toBeVisible();
  // clicking outside closes the picker
  await page.getByRole("button", { name: /Sprog/ }).click();
  await page.getByRole("heading", { name: "Velkommen tilbage" }).click();
  await expect(page.getByRole("menuitemradio")).toHaveCount(0);
});
