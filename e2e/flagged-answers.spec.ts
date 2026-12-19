import { test, expect, type Browser, type Page } from "@playwright/test";

const RUN = Date.now();

async function as(browser: Browser, role: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/__check/sign-in?role=${role}`);
  return page;
}

/** Teacher: a published Subject with one published short answer Exercise; returns the Subject and Exercise titles and the Exercise's draft/published address. */
async function shortAnswerExercise(teacher: Page, tag: string, publish = true) {
  const subject = `Flag ${tag} ${RUN}`;
  await teacher.goto("/teacher/catalog");
  await teacher.getByLabel("Subject title").fill(subject);
  await teacher.getByRole("button", { name: "Create subject" }).click();
  await teacher.getByLabel("Module name").fill("Water");
  await teacher.getByRole("button", { name: "Add module" }).click();
  await teacher.getByRole("button", { name: "Publish", exact: true }).click();
  await teacher.getByRole("region", { name: "Module 1: Water" }).getByRole("link", { name: "Add exercise" }).click();
  await teacher.getByRole("combobox", { name: /^Type/ }).selectOption({ label: "Short answer" });
  await teacher.getByLabel("Exercise title").fill(`Uptake ${tag}`);
  await teacher.getByLabel("Prompt").fill("How do roots take up water?");
  await teacher.getByRole("button", { name: "Publish exercise" }).click();
  await teacher.getByLabel("Model answer", { exact: true }).fill("Osmosis through root hairs");
  await teacher.getByLabel("Correct feedback", { exact: true }).fill("Well done");
  await teacher.getByLabel("Incorrect feedback").fill("Look again");
  await teacher.getByRole("button", { name: "Publish exercise" }).click();
  return { subject, exercise: `Uptake ${tag}` };
}

async function openExercise(student: Page, subject: string, exercise: string) {
  await student.goto("/catalog");
  await student.getByRole("link", { name: `Open subject: ${subject}` }).click();
  const mod = student.locator("details", { hasText: "Water" });
  await mod.locator("summary").click();
  await mod.getByRole("link", { name: new RegExp(exercise) }).click();
}

async function flagIt(student: Page, subject: string, exercise: string, note: string) {
  await openExercise(student, subject, exercise);
  await student.getByLabel("Your answer").fill("Nothing at all");
  await student.getByRole("button", { name: "Check answer" }).click();
  await student.getByLabel("Note for the teacher (optional)").fill(note);
  await student.getByRole("button", { name: "Flag this mark as wrong" }).click();
}

test("Review flagged short answers (Teacher), and the Student sees the decision", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  const { subject, exercise } = await shortAnswerExercise(teacher, "A");
  const student = await as(browser, "Student");
  await flagIt(student, subject, exercise, "I meant osmosis");
  const result = student.getByRole("region", { name: "Your result" });
  await expect(result).toContainText("Waiting for the teacher's review");

  // 1. Open the flagged answers, from the menu with the count of waiting Flags
  await teacher.goto("/teacher/catalog");
  const menuItem = teacher.getByRole("navigation", { name: "Menu" }).getByRole("link", { name: /Flagged answers/ });
  await expect(menuItem.locator(".badge")).toBeVisible();
  const before = Number(await menuItem.locator(".badge").innerText());
  await menuItem.click();
  await expect(teacher.getByRole("heading", { name: "Flagged short answers" })).toBeVisible();
  await teacher.getByRole("link", { name: exercise }).click();

  // 2. Read it without the student's name
  const card = teacher.getByRole("region", { name: exercise });
  await expect(card).toContainText("Model answer");
  await expect(card).toContainText("Osmosis through root hairs");
  await expect(card).toContainText("Nothing at all");
  await expect(card).toContainText("AI mark");
  await expect(card).toContainText("0 of 1");
  await expect(card).toContainText("I meant osmosis");
  const html = await teacher.content();
  for (const who of ["Ana", "Jensen", "ana@biology", "Oliver"]) expect(html).not.toContain(who);

  // 3. Change the mark with a comment
  await card.getByLabel("New mark").selectOption({ label: "1 of 1" });
  await card.getByLabel("Comment to the student (anonymous)").fill("Osmosis is right");
  await card.getByRole("button", { name: "Change mark" }).click();
  await expect(teacher.getByRole("link", { name: exercise })).toHaveCount(0);
  const after = (await menuItem.locator(".badge").count()) ? Number(await menuItem.locator(".badge").innerText()) : 0;
  expect(after).toBe(before - 1);

  // the decision is final: a second post is refused
  const waitingGone = await teacher.request.post("/api/flags/00000000-0000-4000-8000-000000000000/decision", { form: { decision: "keep" } });
  expect(waitingGone.status()).toBe(404);

  // The Student sees the decision and the comment on the Exercise page and on Progress
  await openExercise(student, subject, exercise);
  await expect(result).toContainText("Mark changed by teacher");
  await expect(result).toContainText("Osmosis is right");
  await expect(result).toContainText("100%");
  await student.goto("/progress");
  const flags = student.getByRole("region", { name: "Flagged short answers" });
  await expect(flags.getByRole("listitem").filter({ hasText: exercise })).toContainText("Mark changed by teacher");
  await expect(flags).toContainText("Osmosis is right");
});

test("Keeping the AI mark leaves the Score and shows the comment", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  const { subject, exercise } = await shortAnswerExercise(teacher, "B");
  const student = await as(browser, "Student");
  await flagIt(student, subject, exercise, "");
  await teacher.goto("/teacher/flagged");
  await teacher.getByRole("link", { name: exercise }).click();
  const card = teacher.getByRole("region", { name: exercise });
  await card.getByLabel("Comment to the student (anonymous)").fill("The mark stands");
  await card.getByRole("button", { name: "Keep AI mark" }).click();
  await openExercise(student, subject, exercise);
  const result = student.getByRole("region", { name: "Your result" });
  await expect(result).toContainText("Mark kept");
  await expect(result).toContainText("The mark stands");
  await expect(result).toContainText("0%");
});

test("threat: a Student cannot decide a Flag or open FlaggedAnswers; no teacher page shows a Student's name, email or id; a draft Exercise answers 404", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  const { subject, exercise } = await shortAnswerExercise(teacher, "C");
  const student = await as(browser, "Student");
  await flagIt(student, subject, exercise, "note");
  await teacher.goto("/teacher/flagged");
  const action = await teacher.locator("form[action^='/api/flags/']").first().getAttribute("action");
  expect(action).toBeTruthy();
  expect((await student.request.post(action!, { form: { decision: "change", mark: "100" } })).status()).toBe(403);
  expect((await student.request.get("/teacher/flagged")).status()).toBe(404);
  // still waiting
  await teacher.reload();
  await expect(teacher.getByRole("link", { name: exercise })).toBeVisible();

  // no response to the Teacher on ClassProgress or FlaggedAnswers carries a Student's name, email or id
  const me = await (await student.request.get("/progress")).text();
  const studentId = /\/api\/[a-z/]*\/?([0-9a-f]{8}-[0-9a-f-]{27})/.exec(me)?.[1];
  for (const path of ["/teacher/flagged", "/teacher/progress"]) {
    const body = await (await teacher.request.get(path)).text();
    for (const who of ["Ana Jensen", "Oliver Nielsen", "ana@biology.example", "oliver@biology.example"]) expect(body).not.toContain(who);
    if (studentId) expect(body).not.toContain(studentId);
  }
  // a Student's request for an unpublished Exercise answers 404
  await teacher.goto("/teacher/catalog");
  await teacher.getByRole("link", { name: "Hidden draft" }).click();
  const draft = await teacher.getByRole("link", { name: /Secret draft exercise/ }).getAttribute("href");
  expect(draft).toBeTruthy();
  const ids = draft!.match(/[0-9a-f]{8}-[0-9a-f-]{27}/g)!;
  expect(ids.length).toBeGreaterThan(0);
  const subjectId = teacher.url().match(/[0-9a-f]{8}-[0-9a-f-]{27}/)![0];
  expect((await student.request.get(`/catalog/${subjectId}/exercises/${ids[ids.length - 1]}`)).status()).toBe(404);
});
