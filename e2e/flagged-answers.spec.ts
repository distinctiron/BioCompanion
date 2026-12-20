import { test, expect, type Browser, type Page } from "@playwright/test";

const RUN = Date.now();
let addresses = 0;

async function as(browser: Browser, role: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/__check/sign-in?role=${role}`);
  return page;
}

/** Teacher: a published Subject with one published short answer Exercise; returns the Subject and Exercise titles and the Exercise's draft/published address. */
async function shortAnswerExercise(teacher: Page, tag: string, points = 1) {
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
  await teacher.getByLabel("Points").fill(String(points));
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

/** A Student's own id, as their own browser holds it in the sign-in cookie they were given. */
async function ownId(student: Page): Promise<string> {
  const cookie = (await student.context().cookies()).find((c) => c.name === "session")!;
  const id = JSON.parse(Buffer.from(cookie.value.split(".")[0], "base64url").toString("utf8")).pid as string;
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
  return id;
}

/** A new Student joins the Class with the Invite link and signs in. */
async function newStudent(browser: Browser, link: string, n: number): Promise<Page> {
  const context = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": `198.51.100.${10 + ++addresses}` } });
  const student = await context.newPage();
  await student.goto(`/sign-up?code=${link.split("/join/")[1]}`);
  await student.getByLabel("First name").fill(`Wendeline${n}`);
  await student.getByLabel("Last name").fill(`Brackenfold${RUN}`);
  await student.getByLabel("School email").fill(`wb${n}-${RUN}@school.example`);
  await student.getByLabel("Password", { exact: true }).fill("photosynthesis-42");
  await student.getByLabel("Confirm password").fill("photosynthesis-42");
  await student.getByLabel("I agree to the class rules and privacy notice").check();
  await student.getByRole("button", { name: "Create account and join class" }).click();
  await student.waitForURL((u) => !u.pathname.startsWith("/sign-up"));
  return student;
}

async function answer(student: Page, subject: string, exercise: string, text: string) {
  await openExercise(student, subject, exercise);
  await student.getByLabel("Your answer").fill(text);
  await student.getByRole("button", { name: /Check answer|Try again/ }).click();
  await expect(student.getByRole("region", { name: "Your result" })).toBeVisible();
}

/** Teacher: the address the open card's decision form posts to, as the page holds it. */
async function decisionAddress(teacher: Page, exercise: string): Promise<string> {
  await teacher.goto("/teacher/flagged");
  await teacher.getByRole("link", { name: exercise }).click();
  const action = await teacher.getByRole("region", { name: exercise }).locator("form").getAttribute("action");
  expect(action).toMatch(/^\/api\/flags\/[0-9a-f-]{36}\/decision$/);
  return action!;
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
  const { subject, exercise } = await shortAnswerExercise(teacher, "A", 2);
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
  await expect(card).toContainText("0 of 2");
  await expect(card).toContainText("I meant osmosis");
  const html = await teacher.content();
  for (const who of ["Ana", "Jensen", "ana@biology", "Oliver"]) expect(html).not.toContain(who);
  const action = await card.locator("form").getAttribute("action");
  expect(action).toMatch(/^\/api\/flags\/[0-9a-f-]{36}\/decision$/);

  // 3. Change the mark from 0 of 2 to 2 of 2, with a comment
  await card.getByLabel("New mark").selectOption({ label: "2 of 2" });
  await card.getByLabel("Comment to the student (anonymous)").fill("Osmosis is right");
  await card.getByRole("button", { name: "Change mark" }).click();
  await expect(teacher.getByRole("link", { name: exercise })).toHaveCount(0);
  const after = (await menuItem.locator(".badge").count()) ? Number(await menuItem.locator(".badge").innerText()) : 0;
  expect(after).toBe(before - 1);

  // The Student sees the decision and the comment on the Exercise page and on Progress
  await openExercise(student, subject, exercise);
  await expect(result).toContainText("Mark changed by teacher");
  await expect(result).toContainText("Osmosis is right");
  await expect(result).toContainText("100%");
  await student.goto("/progress");
  const flags = student.getByRole("region", { name: "Flagged short answers" });
  await expect(flags.getByRole("listitem").filter({ hasText: exercise })).toContainText("Mark changed by teacher");
  await expect(flags).toContainText("Osmosis is right");

  // The decision is final: a second decision on the same Flag is refused and changes nothing
  const again = await teacher.request.post(action!, { form: { decision: "change", mark: "0", comment: "Second thoughts" }, maxRedirects: 0 });
  expect(again.status()).toBe(409);
  await teacher.goto("/teacher/flagged");
  await expect(teacher.getByRole("link", { name: exercise })).toHaveCount(0);
  await openExercise(student, subject, exercise);
  await expect(result).toContainText("Mark changed by teacher");
  await expect(result).toContainText("Osmosis is right");
  await expect(result).not.toContainText("Second thoughts");
  await expect(result).toContainText("100%");
});

test("Changing a flagged mark from 0 of 2 to 2 of 2 moves the class average on Class progress", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  const { subject, exercise } = await shortAnswerExercise(teacher, "Avg", 2);
  await teacher.goto("/teacher/class");
  await teacher.getByLabel("Joining closes").fill("");
  await teacher.getByLabel("Close joining now").uncheck();
  await teacher.getByRole("button", { name: "Save" }).click();
  await expect(teacher.getByRole("status")).toContainText("Saved");
  await teacher.goto("/teacher/class/invite");
  const link = await teacher.getByRole("textbox", { name: "Link", exact: true }).inputValue();
  const students: Page[] = [];
  for (let i = 0; i < 5; i++) {
    const s = await newStudent(browser, link, i);
    await answer(s, subject, exercise, "Nothing at all");
    students.push(s);
  }
  await students[0].getByRole("button", { name: "Flag this mark as wrong" }).click();
  await expect(students[0].getByRole("region", { name: "Your result" })).toContainText("Waiting for the teacher's review");

  const row = () => teacher.getByRole("region", { name: subject }).getByRole("row", { name: new RegExp(exercise) });
  await teacher.goto("/teacher/progress");
  await expect(row().getByRole("cell").nth(1)).toHaveText("0%");

  await teacher.goto("/teacher/flagged");
  await teacher.getByRole("link", { name: exercise }).click();
  const card = teacher.getByRole("region", { name: exercise });
  await card.getByLabel("New mark").selectOption({ label: "2 of 2" });
  await card.getByRole("button", { name: "Change mark" }).click();
  await expect(teacher.getByRole("link", { name: exercise })).toHaveCount(0);

  // one of five Students now has 100%: the class average moves from 0% to 20%
  await teacher.goto("/teacher/progress");
  await expect(row().getByRole("cell").nth(1)).toHaveText("20%");
  await expect(teacher.getByRole("region", { name: subject }).getByRole("row", { name: new RegExp(`^${subject}`) })).toContainText("20%");
  await openExercise(students[0], subject, exercise);
  await expect(students[0].getByRole("region", { name: "Your result" })).toContainText("100%");
});

test("The decision address answers 403 to a Student, 400 to a mark outside 0, 50 or 100, 404 to an unknown Flag and 409 once decided", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  const { subject, exercise } = await shortAnswerExercise(teacher, "D");
  const student = await as(browser, "Student");
  await flagIt(student, subject, exercise, "");
  const action = await decisionAddress(teacher, exercise);
  const post = (page: Page, path: string, form: Record<string, string>) => page.request.post(path, { form, maxRedirects: 0 });
  expect((await post(student, action, { decision: "change", mark: "100" })).status()).toBe(403);
  expect((await post(student, action, { decision: "keep" })).status()).toBe(403);
  expect((await post(teacher, action, { decision: "change", mark: "70" })).status()).toBe(400);
  expect((await post(teacher, "/api/flags/00000000-0000-4000-8000-00000000ffff/decision", { decision: "keep" })).status()).toBe(404);
  expect((await post(teacher, "/api/flags/not-a-flag/decision", { decision: "keep" })).status()).toBe(404);
  // none of those decided it
  await teacher.goto("/teacher/flagged");
  await expect(teacher.getByRole("link", { name: exercise })).toBeVisible();
  expect((await post(teacher, action, { decision: "keep", comment: "Fair" })).status()).toBe(303);
  expect((await post(teacher, action, { decision: "keep", comment: "Again" })).status()).toBe(409);
  await openExercise(student, subject, exercise);
  await expect(student.getByRole("region", { name: "Your result" })).toContainText("Mark kept");
  await expect(student.getByRole("region", { name: "Your result" })).toContainText("Fair");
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

test("threat: a Student cannot decide a Flag, open FlaggedAnswers or change the catalog; no teacher page shows a Student's name, email or id; a draft answers 404, preview or not", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  const { subject, exercise } = await shortAnswerExercise(teacher, "C");
  const student = await as(browser, "Student");
  await flagIt(student, subject, exercise, "note");
  const action = await decisionAddress(teacher, exercise);
  expect((await student.request.post(action, { form: { decision: "change", mark: "100" }, maxRedirects: 0 })).status()).toBe(403);
  expect((await student.request.get("/teacher/flagged")).status()).toBe(404);
  // still waiting
  await teacher.goto("/teacher/flagged");
  await expect(teacher.getByRole("link", { name: exercise })).toBeVisible();

  // no response to the Teacher on ClassProgress, QuestionQueue or FlaggedAnswers carries a Student's name, email or id
  const ids = [await ownId(student)];
  const flagId = action.split("/")[3];
  for (const path of ["/teacher/flagged", `/teacher/flagged?flag=${flagId}`, "/teacher/progress", "/teacher/questions"]) {
    const body = await (await teacher.request.get(path)).text();
    for (const who of ["Ana Jensen", "Oliver Nielsen", "ana@biology.example", "oliver@biology.example"]) expect(body).not.toContain(who);
    for (const id of ids) expect(body).not.toContain(id);
  }

  // a Student's request to publish, edit or delete catalog content answers 403, for real ids
  await teacher.goto("/teacher/catalog");
  await teacher.getByRole("link", { name: subject }).click();
  await teacher.waitForURL(/\/teacher\/catalog\/[0-9a-f-]{36}/);
  const subjectId = teacher.url().match(/[0-9a-f]{8}-[0-9a-f-]{27}/)![0];
  const exerciseHref = await teacher.getByRole("link", { name: new RegExp(exercise) }).first().getAttribute("href");
  const exerciseId = exerciseHref!.match(/[0-9a-f]{8}-[0-9a-f-]{27}/g)!.pop()!;
  const r = student.request;
  expect((await r.post(`/api/catalog/subjects/${subjectId}/publish`, { maxRedirects: 0 })).status()).toBe(403);
  expect((await r.post(`/api/catalog/subjects/${subjectId}`, { form: { title: "Mine now", level: "" }, maxRedirects: 0 })).status()).toBe(403);
  expect((await r.post(`/api/catalog/subjects/${subjectId}/delete`, { maxRedirects: 0 })).status()).toBe(403);
  for (const act of ["publish", "unpublish", "delete"]) {
    expect((await r.post(`/api/catalog/exercises/${exerciseId}`, { form: { action: act, subject: subjectId }, maxRedirects: 0 })).status()).toBe(403);
  }
  expect((await r.post(`/api/catalog/exercises/${exerciseId}`, { form: { title: "Mine now", type: "short-answer", prompt: "x", subject: subjectId }, maxRedirects: 0 })).status()).toBe(403);
  // nothing changed for the Student
  await openExercise(student, subject, exercise);
  await expect(student.getByRole("heading", { name: exercise })).toBeVisible();

  // a Student's request for an unpublished Exercise or Lesson answers 404, with ?preview=1 too
  await teacher.goto("/teacher/catalog");
  await teacher.getByRole("link", { name: "Hidden draft" }).click();
  await teacher.waitForURL(/\/teacher\/catalog\/[0-9a-f-]{36}/);
  const hiddenId = teacher.url().match(/[0-9a-f]{8}-[0-9a-f-]{27}/)![0];
  const draft = await teacher.getByRole("link", { name: "Secret draft exercise", exact: true }).getAttribute("href");
  const draftId = draft!.match(/[0-9a-f]{8}-[0-9a-f-]{27}/g)!.pop()!;
  await teacher.goto("/teacher/catalog");
  await teacher.getByRole("link", { name: "Cell Biology" }).click();
  await teacher.waitForURL(/\/teacher\/catalog\/[0-9a-f-]{36}/);
  const cellId = teacher.url().match(/[0-9a-f]{8}-[0-9a-f-]{27}/)![0];
  const draftLessonId = (await teacher.locator('form[aria-label="Lesson: Osmosis (unfinished)"]').getAttribute("id"))!.replace("lesson-", "");
  expect(draftLessonId).toMatch(/^[0-9a-f-]{36}$/);
  for (const q of ["", "?preview=1", "?preview=true"]) {
    expect((await r.get(`/catalog/${hiddenId}/exercises/${draftId}${q}`)).status()).toBe(404);
    expect((await r.get(`/catalog/${cellId}/lessons/${draftLessonId}${q}`)).status()).toBe(404);
  }
});
