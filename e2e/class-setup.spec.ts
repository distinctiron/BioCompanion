import { test, expect } from "@playwright/test";

test("Set up the class and invite students, as Teacher", async ({ page }) => {
  // Check mode seeds the one Class; start from no Class, as on the Teacher's first day.
  await page.goto("/__check/sign-in?role=Teacher&next=%2F__check%2Fno-class%3Fnext%3D%252Fteacher%252Fclass");
  await expect(page).toHaveURL(/\/teacher\/class$/);

  // 1. Create the class (ClassSetup)
  await expect(page.getByRole("heading", { name: "Create your class" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Class details" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Joining" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Cancel" })).toBeVisible();
  await page.getByLabel("Class name").fill("Biology 2.g");
  await page.getByLabel("Level").fill("2.g");
  await page.getByRole("button", { name: "Create class" }).click();

  // 2. Share the join code or invite links (InviteStudents)
  await expect(page).toHaveURL(/\/teacher\/class\/invite$/);
  await expect(page.getByRole("heading", { name: "Invite students" })).toBeVisible();
  await expect(page.getByText("Biology 2.g").first()).toBeVisible();
  await expect(page.getByText("Joining is closed")).toHaveCount(0);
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

  // Joining: a closing date still to come leaves joining open (ClassSetup, then InviteStudents)
  await page.getByRole("link", { name: "Class setup", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Class setup" })).toBeVisible();
  await expect(page.getByLabel("Class name")).toHaveValue("Biology 2.g");
  await expect(page.getByLabel("Level")).toHaveValue("2.g");
  await page.getByLabel("Joining closes").fill("2099-01-31");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
  await expect(page.getByLabel("Joining closes")).toHaveValue("2099-01-31");
  await expect(page.getByLabel("Close joining now")).not.toBeChecked();
  await page.getByRole("link", { name: "Invite students" }).first().click();
  await expect(page.getByRole("heading", { name: "Invite students" })).toBeVisible();
  await expect(page.getByText("Joining is closed")).toHaveCount(0);

  // a closing date that has passed closes joining
  await page.getByRole("link", { name: "Class setup", exact: true }).click();
  await page.getByLabel("Joining closes").fill("2020-01-31");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
  await page.getByRole("link", { name: "Invite students" }).first().click();
  await expect(page.getByText("Joining is closed")).toBeVisible();

  // "Close joining now" closes joining whatever the date
  await page.getByRole("link", { name: "Class setup", exact: true }).click();
  await page.getByLabel("Joining closes").fill("2099-01-31");
  await page.getByLabel("Close joining now").check();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
  await expect(page.getByLabel("Close joining now")).toBeChecked();
  await page.getByRole("link", { name: "Invite students" }).first().click();
  await expect(page.getByText("Joining is closed")).toBeVisible();

  // 3. See who has joined (ClassRoster)
  await page.getByRole("link", { name: "See who has joined" }).click();
  await expect(page).toHaveURL(/\/teacher\/roster$/);
  await expect(page.getByRole("heading", { name: "Class roster" })).toBeVisible();
  await expect(page.getByRole("columnheader")).toHaveText(["Name", "Joined", "Last active", "Actions"]);
  await expect(page.getByRole("cell", { name: "Ana Jensen", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Oliver Nielsen", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Mette Lund", exact: true })).toHaveCount(0);
  // only name, join date and last active date: no emails, no results
  await expect(page.locator("body")).not.toContainText("@biology.example");
  await expect(page.getByRole("link", { name: "Invite more students" })).toBeVisible();
  await page.getByLabel("Search by name").fill("oliv");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByRole("cell", { name: "Oliver Nielsen", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Ana Jensen", exact: true })).toHaveCount(0);
  // the roster fits a phone
  await page.setViewportSize({ width: 375, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
});

test("with no Class yet, InviteStudents sends the Teacher to ClassSetup to create it", async ({ page }) => {
  await page.goto("/__check/sign-in?role=Teacher&next=%2F__check%2Fno-class%3Fnext%3D%252Fteacher%252Fclass%252Finvite");
  // with no Class, InviteStudents sends the Teacher to create it
  await expect(page).toHaveURL(/\/teacher\/class$/);
  await expect(page.getByRole("heading", { name: "Create your class" })).toBeVisible();
  await expect(page.getByText("A join code is generated when you create the class.")).toBeVisible();
  await page.getByLabel("Class name").fill("Biology 2.g");
  await page.getByLabel("Level").fill("2.g");
  await page.getByRole("button", { name: "Create class" }).click();
  await expect(page.getByTestId("join-code")).toHaveText(/^[A-Z0-9]{8}$/);
});

test("a Student cannot open the class pages, and an anonymous visitor goes to Login", async ({ page, browser }) => {
  await page.goto("/__check/sign-in?role=Student");
  expect((await page.goto("/teacher/class"))?.status()).toBe(404);
  const anon = await browser.newPage();
  await anon.goto("/teacher/class/invite");
  await expect(anon).toHaveURL(/\/login/);
  expect((await page.goto("/teacher/roster"))?.status()).toBe(404);
  await anon.goto("/teacher/roster");
  await expect(anon).toHaveURL(/\/login/);
});

test("the class pages fit a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/__check/sign-in?role=Teacher&next=/teacher/class");
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(wide).toBe(false);
});
