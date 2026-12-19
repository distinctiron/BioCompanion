import { test, expect } from "@playwright/test";

test("Set up the class and invite students, as Teacher", async ({ page }) => {
  await page.goto("/__check/sign-in?role=Teacher&next=/teacher/class");

  // 1. Create the class (ClassSetup). Check mode starts with the one Class seeded, so
  // InviteStudents has a code to show: here the Teacher sets its details.
  await expect(page.getByRole("heading", { name: "Class setup" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Class details" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Joining" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Cancel" })).toBeVisible();
  await page.getByLabel("Class name").fill("Biology 2.g");
  await page.getByLabel("Level").fill("2.g");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toContainText("Saved");

  // 2. Share the join code or invite links (InviteStudents)
  await page.getByRole("link", { name: "Invite students" }).first().click();
  await expect(page).toHaveURL(/\/teacher\/class\/invite$/);
  await expect(page.getByRole("heading", { name: "Invite students" })).toBeVisible();
  await expect(page.getByText("Biology 2.g").first()).toBeVisible();
  const code = (await page.getByTestId("join-code").innerText()).trim();
  expect(code).toMatch(/^[A-Z0-9]{8}$/);
  await expect(page.getByRole("textbox", { name: "Link", exact: true })).toHaveValue(new RegExp(`/join/${code}$`));
  await expect(page.getByRole("button", { name: "Copy code" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible();

  await page.getByLabel("Student emails").fill("new1@school.example\nnew2@school.example");
  await page.getByRole("button", { name: "Send invites" }).click();
  await expect(page.getByRole("status")).toContainText("Sent 2 invites");

  await page.getByRole("button", { name: "New code" }).click();
  await expect(page.getByTestId("join-code")).not.toHaveText(code);
  const next = (await page.getByTestId("join-code").innerText()).trim();
  expect(next).toMatch(/^[A-Z0-9]{8}$/);
  await expect(page.getByRole("textbox", { name: "Link", exact: true })).toHaveValue(new RegExp(`/join/${next}$`));

  // joining: closing date and "Close joining now" (ClassSetup)
  await page.getByRole("link", { name: "Class setup" }).click();
  await expect(page.getByLabel("Class name")).toHaveValue("Biology 2.g");
  await page.getByLabel("Joining closes").fill("2099-01-31");
  await page.getByLabel("Close joining now").check();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
  await expect(page.getByLabel("Joining closes")).toHaveValue("2099-01-31");
  await expect(page.getByLabel("Close joining now")).toBeChecked();

  // 3. See who has joined (ClassRoster, built by another ticket): the way leads there
  await page.getByRole("link", { name: "Invite students" }).first().click();
  await expect(page.getByText("Joining is closed")).toBeVisible();
  await expect(page.getByRole("link", { name: "See who has joined" })).toHaveAttribute("href", "/teacher/roster");
});

test("a Student cannot open the class pages, and an anonymous visitor goes to Login", async ({ page, browser }) => {
  await page.goto("/__check/sign-in?role=Student");
  expect((await page.goto("/teacher/class"))?.status()).toBe(404);
  const anon = await browser.newPage();
  await anon.goto("/teacher/class/invite");
  await expect(anon).toHaveURL(/\/login/);
});

test("the class pages fit a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/__check/sign-in?role=Teacher&next=/teacher/class");
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(wide).toBe(false);
});
