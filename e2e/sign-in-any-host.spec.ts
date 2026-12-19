import { test, expect } from "@playwright/test";

// The factory opens the app at 127.0.0.1, not localhost: signing in must hold on the host the
// browser came by, so the sign-in redirect keeps that host.
const port = Number(process.env.PORT || 3000);
const at = `http://127.0.0.1:${port}`;

test("signed in at 127.0.0.1, the Teacher opens ClassSetup", async ({ page }) => {
  await page.goto(`${at}/__check/sign-in?role=Teacher&next=%2Fteacher%2Fclass`);
  await expect(page).toHaveURL(`${at}/teacher/class`);
  await expect(page.getByRole("heading", { name: "Class details" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Joining" })).toBeVisible();
});

test("signed in at 127.0.0.1, the Teacher opens InviteStudents with the class's code and link", async ({ page }) => {
  await page.goto(`${at}/__check/sign-in?role=Teacher&next=%2Fteacher%2Fclass%2Finvite`);
  await expect(page).toHaveURL(`${at}/teacher/class/invite`);
  await expect(page.getByRole("heading", { name: "Invite students" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Join code" })).toBeVisible();
  await expect(page.getByTestId("join-code")).toHaveText(/^[A-Z0-9]{8}$/);
  await expect(page.getByRole("heading", { name: "Invite link" })).toBeVisible();
});
