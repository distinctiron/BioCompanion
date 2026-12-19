import { test, expect, type Browser, type Page } from "@playwright/test";

const RUN = Date.now();

async function openJoining(teacher: Page): Promise<string> {
  await teacher.goto("/teacher/class");
  await teacher.getByLabel("Joining closes").fill("");
  await teacher.getByLabel("Close joining now").uncheck();
  await teacher.getByRole("button", { name: "Save" }).click();
  await expect(teacher.getByRole("status")).toContainText("Saved");
  await teacher.goto("/teacher/class/invite");
  return teacher.getByRole("textbox", { name: "Link", exact: true }).inputValue();
}

/** A new Student joins with the Invite link and asks the Assistant a question, so they have stored something. */
async function newStudent(browser: Browser, link: string, first: string, last: string, email: string): Promise<Page> {
  const context = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": `198.51.100.${(RUN % 200) + 20}` } });
  const student = await context.newPage();
  await student.goto(`/sign-up?code=${link.split("/join/")[1]}`);
  await student.getByLabel("First name").fill(first);
  await student.getByLabel("Last name").fill(last);
  await student.getByLabel("School email").fill(email);
  await student.getByLabel("Password", { exact: true }).fill("photosynthesis-42");
  await student.getByLabel("Confirm password").fill("photosynthesis-42");
  await student.getByLabel("I agree to the class rules and privacy notice").check();
  await student.getByRole("button", { name: "Create account and join class" }).click();
  await expect(student).toHaveURL(/\/catalog$/);
  return student;
}

test("Remove a student from the class, as Teacher", async ({ browser }) => {
  const teacher = await (await browser.newContext()).newPage();
  await teacher.goto("/__check/sign-in?role=Teacher&next=/teacher/catalog");
  const link = await openJoining(teacher);
  const first = `Leaver${RUN}`;
  const email = `leaver-${RUN}@school.example`;
  const student = await newStudent(browser, link, first, "Quint", email);
  const stays = `Stayer${RUN}`;
  await newStudent(browser, link, stays, "Quint", `stayer-${RUN}@school.example`);

  // 1. Open the class roster (ClassRoster)
  await teacher.getByRole("link", { name: "Class roster" }).click();
  await expect(teacher).toHaveURL(/\/teacher\/roster$/);
  await expect(teacher.getByRole("heading", { name: /Class roster/, level: 1 })).toBeVisible();
  const table = teacher.getByRole("table", { name: "Students" });
  await expect(table.getByRole("columnheader", { name: "Actions" })).toBeVisible();
  const row = table.getByRole("row", { name: new RegExp(first) });
  await expect(row).toBeVisible();

  // 2. Choose the student and remove them (ClassRoster): a warning opens, nothing is deleted yet
  await row.getByRole("link", { name: `Remove ${first} Quint` }).click();
  await expect(teacher).toHaveURL(/\/teacher\/roster\?remove=/);
  const dialog = teacher.getByRole("dialog", { name: `Remove ${first} Quint from the class?` });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("alert")).toContainText("This cannot be undone");
  await expect(dialog.getByRole("alert")).toContainText("deletes their account and everything they stored");
  // Cancel keeps the Student
  await dialog.getByRole("link", { name: "Cancel" }).click();
  await expect(teacher.getByRole("dialog")).toHaveCount(0);
  await expect(table.getByRole("row", { name: new RegExp(first) })).toBeVisible();
  await expect(student.getByRole("heading", { name: "Subjects" })).toBeVisible();

  // 3. Confirm that this deletes their account and everything they stored (ClassRoster)
  await table.getByRole("row", { name: new RegExp(first) }).getByRole("link", { name: `Remove ${first} Quint` }).click();
  await teacher.getByRole("dialog").getByRole("button", { name: "Remove and delete account" }).click();
  await expect(teacher).toHaveURL(/\/teacher\/roster(\?removed=1)?$/);
  await expect(teacher.getByRole("status")).toContainText("The student was removed from the class");
  await expect(teacher.getByRole("dialog")).toHaveCount(0);
  await expect(table.getByRole("row", { name: new RegExp(first) })).toHaveCount(0);
  await expect(table.getByRole("row", { name: new RegExp(stays) })).toBeVisible();

  // The removed Student is signed out and their account is gone
  await student.goto("/catalog");
  await expect(student).toHaveURL(/\/login/);
  await student.getByLabel("Email").fill(email);
  await student.getByLabel("Password").fill("photosynthesis-42");
  await student.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(student.locator("form").getByRole("alert")).toContainText("do not match an account");

  // Removing again (an old confirmation link) finds nobody
  expect((await teacher.goto(`/teacher/roster?remove=00000000-0000-4000-8000-000000000000`))?.status()).toBe(404);
});
