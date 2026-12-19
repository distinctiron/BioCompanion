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

/** Teacher: a published Subject whose one Module has one published multiple choice Exercise (first option right). */
async function publishedExercise(teacher: Page, subject: string, module: string, exercise: string) {
  await teacher.goto("/teacher/catalog");
  await teacher.getByLabel("Subject title").fill(subject);
  await teacher.getByRole("button", { name: "Create subject" }).click();
  await teacher.getByLabel("Module name").fill(module);
  await teacher.getByRole("button", { name: "Add module" }).click();
  await teacher.getByRole("button", { name: "Publish", exact: true }).click();
  await teacher.getByRole("group", { name: `Exercises: ${module}` }).getByRole("link", { name: "Add exercise" }).click();
  await teacher.getByLabel("Exercise title").fill(exercise);
  await teacher.getByLabel("Prompt").fill(`${exercise}: which one is right?`);
  await teacher.getByLabel("Option A", { exact: true }).fill("The right one");
  await teacher.getByLabel("Option B", { exact: true }).fill("The wrong one");
  await teacher.getByLabel("Right answer A").check();
  await teacher.getByLabel("Correct feedback", { exact: true }).fill("Well done");
  await teacher.getByLabel("Incorrect feedback").fill("Look again");
  await teacher.getByRole("button", { name: "Publish exercise" }).click();
}

/** A Student submits an Attempt at the Exercise (page ExerciseAttempt), so it counts in the class figures. */
async function attempt(student: Page, subject: string, module: string, exercise: string, option: string) {
  await student.goto("/catalog");
  await student.getByRole("link", { name: `Open subject: ${subject}` }).click();
  await student.locator("details", { hasText: module }).locator("summary").click();
  await student.getByRole("link", { name: new RegExp(exercise) }).click();
  await student.getByRole("radio", { name: option }).check();
  await student.getByRole("button", { name: /Check answer|Try again/ }).click();
  await expect(student.getByRole("region", { name: "Your result" })).toBeVisible();
}

/** A Student asks the Assistant a question, so they have a Conversation stored. */
async function ask(student: Page, question: string) {
  await student.goto("/catalog");
  await student.getByRole("button", { name: "Assistant", exact: true }).click();
  const modal = student.getByRole("dialog", { name: "Assistant" });
  await modal.getByLabel("Message").fill(question);
  await modal.getByRole("button", { name: "Send" }).click();
  await expect(modal.getByRole("list", { name: "Assistant" }).getByRole("listitem").nth(1)).toContainText("This is the stand-in answer.");
  await modal.getByRole("button", { name: "Close" }).last().click();
}

let addresses = 0;

/** A new Student joins the Class with the Invite link (page SignUp). */
async function newStudent(browser: Browser, link: string, first: string, last: string, email: string): Promise<Page> {
  const context = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": `198.51.100.${((RUN + ++addresses * 7) % 200) + 20}` } });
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
  test.setTimeout(120_000); // five Students sign up and try an Exercise
  const teacher = await (await browser.newContext()).newPage();
  await teacher.goto("/__check/sign-in?role=Teacher&next=/teacher/catalog");
  const link = await openJoining(teacher);
  const first = `Leaver${RUN}`;
  const email = `leaver-${RUN}@school.example`;
  const subject = `Removal ${RUN}`;
  await publishedExercise(teacher, subject, "Gills", "Gas exchange check");
  const student = await newStudent(browser, link, first, "Quint", email);
  // The leaving Student stores an Attempt and a Conversation
  await attempt(student, subject, "Gills", "Gas exchange check", "The right one");
  // (no run number in the question: the Guard takes a long number for a phone number and blocks it)
  await ask(student, "Why do fish need gills and not lungs?");
  await student.goto("/questions");
  await expect(student.getByRole("list", { name: "Your past questions" }).getByText("Why do fish need gills and not lungs?")).toBeVisible();
  // Four other Students try it too, so the class figure shows (5 Students): 1 right of 5 -> 20%
  const stays = `Stayer${RUN}`;
  for (let i = 0; i < 4; i++) {
    const other = await newStudent(browser, link, i === 0 ? stays : `Stayer${i}x${RUN}`, "Quint", `stayer${i}-${RUN}@school.example`);
    await attempt(other, subject, "Gills", "Gas exchange check", "The wrong one");
  }
  const figure = () => teacher.getByRole("region", { name: subject }).getByRole("row", { name: /Gas exchange check/ });
  await teacher.goto("/teacher/progress");
  await expect(figure()).not.toContainText("Hidden");
  await expect(figure().getByRole("cell").nth(1)).toHaveText("20%");
  await teacher.goto("/teacher/catalog");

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
  await student.goto("/catalog");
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

  // The class figures recompute without their Attempt: 4 Students have tried it, so the figure is hidden again
  await teacher.getByRole("link", { name: "Class progress" }).click();
  await expect(teacher.getByRole("heading", { name: "Class progress", level: 1 })).toBeVisible();
  await expect(figure()).toContainText("Hidden until 5 students have tried it");

  // Removing again (an old confirmation link) finds nobody
  expect((await teacher.goto(`/teacher/roster?remove=00000000-0000-4000-8000-000000000000`))?.status()).toBe(404);
});
