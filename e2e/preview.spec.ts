import { test, expect, type Browser, type Page } from "@playwright/test";

async function as(browser: Browser, role: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/__check/sign-in?role=${role}`);
  return page;
}

const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAEBgIApD5fRAAAAABJRU5ErkJggg==", "base64");

/** Teacher: a Draft Subject with a Module, a Draft Lesson and a Draft multiple choice Exercise tied to the Lesson. */
async function draftContent(teacher: Page, suffix: string) {
  const subject = `Mycology ${suffix}`;
  await teacher.goto("/teacher/catalog");
  await teacher.getByLabel("Subject title").fill(subject);
  await teacher.getByRole("button", { name: "Create subject" }).click();
  await teacher.getByLabel("Module name").fill("Fungi");
  await teacher.getByRole("button", { name: "Add module" }).click();
  const add = teacher.getByRole("form", { name: "Add lesson: Fungi" });
  await add.getByLabel("Lesson title").fill("Spores");
  await add.getByRole("button", { name: "Add lesson" }).click();
  await teacher.getByRole("form", { name: "Lesson: Spores" }).getByLabel("Lesson text").fill("## How spores travel\nSpores ride the wind.");
  await teacher.getByRole("form", { name: "Lesson: Spores" }).getByRole("button", { name: "Save draft" }).click();
  await teacher.getByRole("group", { name: "Exercises: Spores" }).getByRole("link", { name: "Add exercise" }).click();
  await teacher.getByLabel("Exercise title").fill("Spore check");
  await teacher.getByLabel("Prompt").fill("How do spores travel?");
  await teacher.getByLabel("Option A", { exact: true }).fill("On the wind");
  await teacher.getByLabel("Option B", { exact: true }).fill("By swimming");
  await teacher.getByLabel("Right answer A").check();
  await teacher.getByLabel("Correct feedback", { exact: true }).fill("Windy indeed");
  await teacher.getByLabel("Incorrect feedback").fill("Think of air");
  await teacher.getByRole("button", { name: "Save draft" }).click();
  await teacher.goto("/teacher/catalog");
  await teacher.getByRole("link", { name: new RegExp(subject) }).first().click();
  await expect(teacher.getByRole("heading", { name: `Edit subject: ${subject}` })).toBeVisible();
  return subject;
}

test("Preview content as a student (Teacher)", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  const student = await as(browser, "Student");
  await student.goto("/progress");
  const before = await student.locator("main").innerText();
  // 1. Open a lesson or exercise, a draft included (page CatalogEditor)
  await draftContent(teacher, "A");
  // Preview sits on each Lesson and Exercise, with its eye icon, not on the Subject list
  await expect(teacher.getByRole("link", { name: "Preview lesson: Spores" }).locator("svg")).toHaveCount(1);
  await expect(teacher.getByRole("link", { name: "Preview exercise: Spore check" }).locator("svg")).toHaveCount(1);
  const list = await (await browser.newContext()).newPage();
  await list.goto("/__check/sign-in?role=Teacher&next=/teacher/catalog");
  await expect(list.getByRole("heading", { name: "Catalog", level: 1 })).toBeVisible();
  await expect(list.getByRole("link", { name: /Preview/ })).toHaveCount(0);
  await expect(teacher.getByRole("form", { name: "Lesson: Spores" })).toContainText("Draft");
  // 2. Press Preview (page CatalogEditor)
  await teacher.getByRole("link", { name: "Preview lesson: Spores" }).click();
  // 3. Try the lesson as a student would (page Lesson)
  await expect(teacher.getByRole("heading", { name: "Spores", level: 1 })).toBeVisible();
  await expect(teacher.getByRole("heading", { name: "How spores travel" })).toBeVisible();
  await expect(teacher.getByText("Spores ride the wind.")).toBeVisible();
  await expect(teacher.getByRole("status")).toContainText("nothing here is saved or counted");
  // 4. Try the exercise (page Exercise): scored, not saved
  await teacher.getByRole("link", { name: "Start exercise" }).click();
  await expect(teacher.getByRole("heading", { name: "How do spores travel?" })).toBeVisible();
  await teacher.getByLabel("By swimming").check();
  await teacher.getByRole("button", { name: "Check answer" }).click();
  await expect(teacher.getByText("Score: 0%")).toBeVisible();
  await expect(teacher.getByText("Think of air")).toBeVisible();
  await teacher.getByLabel("On the wind").check();
  await teacher.getByRole("button", { name: /Try again|Check answer/ }).click();
  await expect(teacher.getByText("Score: 100%")).toBeVisible();
  await expect(teacher.getByText("Windy indeed")).toBeVisible();
  // the answer is sent, not put in the address
  expect(teacher.url()).not.toContain("choice");
  // nothing was saved: the same page opened again shows no result
  await teacher.goto(teacher.url());
  await expect(teacher.getByText(/^Score: /)).toHaveCount(0);
  // a Draft short answer is scored in Preview too, and what was typed stays out of the address
  await teacher.getByRole("link", { name: "Back to the catalog editor" }).first().click();
  await teacher.getByRole("group", { name: "Exercises: Fungi" }).getByRole("link", { name: "Add exercise" }).click();
  await teacher.getByRole("combobox", { name: /^Type/ }).selectOption({ label: "Short answer" });
  await teacher.getByLabel("Exercise title").fill("Spore words");
  await teacher.getByLabel("Prompt").fill("What carries spores?");
  await teacher.getByLabel("Model answer", { exact: true }).fill("The wind");
  await teacher.getByLabel("Correct feedback", { exact: true }).fill("Yes, the wind");
  await teacher.getByRole("button", { name: "Save draft" }).click();
  await expect(teacher.getByRole("heading", { name: "Edit exercise: Spore words" })).toBeVisible();
  await teacher.goto("/teacher/catalog");
  await teacher.getByRole("link", { name: /Mycology A/ }).first().click();
  await teacher.getByRole("link", { name: "Preview exercise: Spore words" }).click();
  await expect(teacher.getByRole("heading", { name: "What carries spores?" })).toBeVisible();
  await teacher.getByLabel("Your answer").fill("the   WIND");
  await teacher.getByRole("button", { name: "Check answer" }).click();
  await expect(teacher.getByText("Score: 100%")).toBeVisible();
  await expect(teacher.getByText("Yes, the wind")).toBeVisible();
  expect(decodeURIComponent(teacher.url())).not.toMatch(/wind/i);
  // a Published exercise previewed leaves the Student's figures unchanged
  await teacher.goto("/teacher/catalog");
  await teacher.getByRole("link", { name: /Cell Biology/ }).first().click();
  await teacher.getByRole("link", { name: "Preview exercise: Where is ATP made?" }).click();
  await teacher.getByLabel("Mitochondrion").check();
  await teacher.getByRole("button", { name: "Check answer" }).click();
  await expect(teacher.getByText("Score: 100%")).toBeVisible();
  // Nothing counted: the Class progress page (ClassProgress) is not built yet (its own ticket), so the
  // Student's own Progress page, which shows the same figures and attempts, stands in for it here.
  await student.goto("/progress");
  expect(await student.locator("main").innerText()).toBe(before);
  // the draft lesson is still a Draft, hidden from Students
  await teacher.goto("/teacher/catalog");
  await teacher.getByRole("link", { name: /Mycology A/ }).first().click();
  await expect(teacher.getByRole("form", { name: "Lesson: Spores" })).toContainText("Draft");
  await student.goto("/catalog");
  await expect(student.getByText("Mycology A")).toHaveCount(0);
});

test("A student cannot reach what is not theirs: drafts, previews and the teacher's actions (threat)", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  await draftContent(teacher, "B");
  const subjectId = teacher.url().split("/teacher/catalog/")[1];
  const lessonHref = await teacher.getByRole("link", { name: "Preview lesson: Spores" }).getAttribute("href");
  const exHref = await teacher.getByRole("link", { name: "Preview exercise: Spore check" }).getAttribute("href");
  const moduleAction = await teacher.getByRole("form", { name: "Add lesson: Fungi" }).getAttribute("action");
  const moduleId = moduleAction!.split("/modules/")[1].split("/")[0];
  const exerciseId = exHref!.split("/exercises/")[1].split("?")[0];
  // a picture placed only in the Draft lesson: unpublished media
  await teacher.goto("/teacher/media");
  await teacher.getByLabel("Title").fill("Spore picture B");
  await teacher.locator('input[type="file"]').setInputFiles({ name: "spore.png", mimeType: "image/png", buffer: PIXEL });
  await teacher.getByRole("button", { name: "Upload", exact: true }).click();
  await expect(teacher.getByRole("status")).toContainText("Uploaded");
  const vizId = (await teacher.getByRole("listitem").filter({ hasText: "Spore picture B" }).getAttribute("id"))!.replace("viz-", "");
  await teacher.goto(`/teacher/catalog/${subjectId}`);
  const embed = teacher.getByRole("form", { name: "Embed visualization: Spores" });
  await embed.getByLabel("Visualization").selectOption({ label: "Spore picture B" });
  await embed.getByRole("button", { name: "Embed visualization" }).click();
  await expect(teacher.getByRole("list", { name: "Visualizations: Spores" })).toContainText("Spore picture B");
  // the Teacher's Preview shows it, through a link the app made for the Teacher
  await teacher.goto(lessonHref!);
  await expect(teacher.getByRole("region", { name: "Visualization: Spore picture B" })).toBeVisible();
  const student = await as(browser, "Student");
  const api = student.request;
  // the unpublished media file is 404 for a Student, by its page or its file, in preview mode or not
  for (const href of [`/media/${vizId}`, `/catalog/${subjectId}/visualizations/${vizId}`, `/catalog/${subjectId}/visualizations/${vizId}?preview=1`]) {
    expect((await api.get(href)).status(), href).toBe(404);
  }
  // a draft lesson or exercise is 404 for a Student, in preview mode or not
  for (const href of [lessonHref!, lessonHref!.split("?")[0], exHref!, exHref!.split("?")[0], exHref!.replace("preview=1", "preview=1&choice=0")]) {
    expect((await api.get(href)).status(), href).toBe(404);
  }
  // a Student in preview mode gets no preview of a draft, and the Teacher's page is no Student page
  expect((await api.get(`/catalog/${subjectId}?preview=1`)).status()).toBe(404);
  // the teacher's editing actions are 403 for a Student
  const form = { subject: subjectId, title: "x" };
  for (const url of [`/api/catalog/subjects/${subjectId}`, `/api/catalog/subjects/${subjectId}/publish`, `/api/catalog/subjects/${subjectId}/modules`, `/api/catalog/lessons/${lessonHref!.split("/lessons/")[1].split("?")[0]}`]) {
    expect((await api.post(url, { form, maxRedirects: 0 })).status(), url).toBe(403);
  }
  // editing, publishing, unpublishing and deleting an Exercise or a Module is 403 for a Student too
  for (const action of ["save", "publish", "unpublish", "delete"]) {
    const url = `/api/catalog/exercises/${exerciseId}`;
    expect((await api.post(url, { form: { ...form, action }, maxRedirects: 0 })).status(), `${url} ${action}`).toBe(403);
  }
  expect((await api.post("/api/catalog/exercises/new", { form: { ...form, module: moduleId }, maxRedirects: 0 })).status()).toBe(403);
  for (const move of ["up", "down"]) {
    expect((await api.post(`/api/catalog/modules/${moduleId}`, { form: { ...form, move }, maxRedirects: 0 })).status()).toBe(403);
  }
  expect((await api.post(`/api/catalog/modules/${moduleId}/lessons`, { form, maxRedirects: 0 })).status()).toBe(403);
  expect((await api.post(`/api/catalog/subjects/${subjectId}/delete`, { maxRedirects: 0 })).status()).toBe(403);
  // and none of it changed anything: the Teacher still sees the Draft exercise as it was
  await teacher.goto(`/teacher/catalog/${subjectId}`);
  await expect(teacher.getByRole("group", { name: "Exercises: Spores" })).toContainText("Spore check");
  await expect(teacher.getByRole("group", { name: "Exercises: Spores" })).toContainText("Draft");
  // a Student's attempts need a Published exercise: a draft is 404
  expect((await api.post(`/api/exercises/${exHref!.split("/exercises/")[1].split("?")[0]}/attempts`, { form: { choice: "0" }, maxRedirects: 0 })).status()).toBe(404);
  // the Teacher's preview of an exercise is the Teacher's alone: anonymous goes to sign in
  const anon = await (await browser.newContext()).newPage();
  const res = await anon.request.get(exHref!, { maxRedirects: 0 });
  expect(res.status()).not.toBe(200);
});
