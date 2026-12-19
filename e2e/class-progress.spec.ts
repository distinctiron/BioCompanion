import { test, expect, type Browser, type Page } from "@playwright/test";

async function as(browser: Browser, role: string, next = "") {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/__check/sign-in?role=${role}${next ? `&next=${next}` : ""}`);
  return page;
}

let addresses = 0;
const RUN = Date.now();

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

/** A new Student joins the Class with the Invite link and signs in. */
async function newStudent(browser: Browser, link: string, first: string, last: string, email: string): Promise<Page> {
  const context = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": `203.0.113.${100 + ++addresses}` } });
  const student = await context.newPage();
  await student.goto(`/sign-up?code=${link.split("/join/")[1]}`);
  await student.getByLabel("First name").fill(first);
  await student.getByLabel("Last name").fill(last);
  await student.getByLabel("School email").fill(email);
  await student.getByLabel("Password", { exact: true }).fill("photosynthesis-42");
  await student.getByLabel("Confirm password").fill("photosynthesis-42");
  await student.getByLabel("I agree to the class rules and privacy notice").check();
  await student.getByRole("button", { name: "Create account and join class" }).click();
  await student.waitForURL((u) => !u.pathname.startsWith("/sign-up"));
  return student;
}

/** A Student's own id, as their own browser holds it in the sign-in cookie they were given. */
async function ownId(student: Page): Promise<string> {
  const cookie = (await student.context().cookies()).find((c) => c.name === "session")!;
  const id = JSON.parse(Buffer.from(cookie.value.split(".")[0], "base64url").toString("utf8")).pid as string;
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
  return id;
}

async function attempt(student: Page, subject: string, module: string, exercise: string, option: string) {
  await student.goto("/catalog");
  await student.getByRole("link", { name: `Open subject: ${subject}` }).click();
  await student.locator("details", { hasText: module }).locator("summary").click();
  await student.getByRole("link", { name: new RegExp(exercise) }).click();
  await student.getByRole("radio", { name: option }).check();
  await student.getByRole("button", { name: /Check answer|Try again/ }).click();
  await expect(student.getByRole("region", { name: "Your result" })).toBeVisible();
}

test("See how the class is doing, and never one Student (Teacher)", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  const subject = `Marine ${RUN}`;
  await publishedExercise(teacher, subject, "Reef layers", "Energy flow check");
  await teacher.goto("/teacher/class");
  await teacher.getByLabel("Joining closes").fill("");
  await teacher.getByLabel("Close joining now").uncheck();
  await teacher.getByRole("button", { name: "Save" }).click();
  await expect(teacher.getByRole("status")).toContainText("Saved");
  await teacher.goto("/teacher/class/invite");
  const link = await teacher.getByRole("textbox", { name: "Link", exact: true }).inputValue();

  // 1. Open Class progress (page ClassProgress)
  await teacher.getByRole("link", { name: "Class progress" }).click();
  await expect(teacher.getByRole("heading", { name: "Class progress", level: 1 })).toBeVisible();
  await expect(teacher.getByText("Individual results stay private")).toBeVisible();
  const row = () => teacher.getByRole("region", { name: subject }).getByRole("row", { name: /Energy flow check/ });

  const people: { first: string; last: string; email: string; id: string; page: Page }[] = [];
  const answers = ["The wrong one", "The wrong one", "The wrong one", "The wrong one", "The right one"];
  for (let i = 0; i < 5; i++) {
    const first = `Zephyrine${i}`;
    const last = `Quillfeather${RUN}`;
    const email = `zq${i}-${RUN}@school.example`;
    const page = await newStudent(browser, link, first, last, email);
    people.push({ first, last, email, id: await ownId(page), page });
    // the first Student gets it wrong, then right: one retry
    if (i === 0) {
      await attempt(page, subject, "Reef layers", "Energy flow check", "The wrong one");
      await attempt(page, subject, "Reef layers", "Energy flow check", "The right one");
      answers[0] = "The right one";
    } else await attempt(page, subject, "Reef layers", "Energy flow check", answers[i]);
    await teacher.goto("/teacher/progress");
    if (i < 4) {
      // 2. A figure stays hidden until 5 different Students have an Attempt
      await expect(row()).toContainText("Hidden until 5 students have tried it");
      await expect(teacher.getByRole("region", { name: "Where the class struggles" }).getByText("Energy flow check")).toHaveCount(0);
    }
  }
  // 2. See where the class is struggling (page ClassProgress)
  await expect(row()).not.toContainText("Hidden");
  // latest Attempts: 2 right (first Student's retry counts), 3 wrong -> 40%; one retry over 5 Students -> 0.2
  await expect(row().getByRole("cell").nth(1)).toHaveText("40%");
  await expect(row().getByRole("cell").nth(2)).toHaveText("40%");
  await expect(row().getByRole("cell").nth(3)).toHaveText(/^\d+%$/);
  await expect(row().getByRole("cell").nth(4)).toHaveText("0.2");
  await expect(teacher.getByRole("region", { name: subject }).getByRole("row", { name: new RegExp(`^${subject}`) })).toContainText("40%");
  const struggling = teacher.getByRole("region", { name: "Where the class struggles" });
  await expect(struggling.getByRole("row", { name: /Energy flow check/ })).toContainText(subject);
  await expect(struggling.getByRole("row", { name: /Energy flow check/ })).toContainText("Struggling");

  // The period select narrows to Attempts made in it: today's Attempts are in This week
  await teacher.getByLabel("Period").selectOption({ label: "This week" });
  await teacher.getByRole("button", { name: "Show" }).click();
  await expect(teacher.getByLabel("Period")).toHaveValue("week");
  await expect(row().getByRole("cell").nth(1)).toHaveText("40%");

  // No response contains a Student's name, email or id, or a per-Student row
  const body = await (await teacher.request.get("/teacher/progress")).text();
  for (const p of people) {
    expect(body).not.toContain(p.first);
    expect(body).not.toContain(p.last);
    expect(body).not.toContain(p.email);
    expect(body).not.toContain(p.id);
  }
  const text = await teacher.locator("body").innerText();
  expect(text).not.toMatch(/Quillfeather|Zephyrine|@school\.example/);

  // Phone width: the page still reads
  await teacher.setViewportSize({ width: 375, height: 800 });
  await expect(teacher.getByRole("heading", { name: "Class progress", level: 1 })).toBeVisible();
  const widest = await teacher.evaluate(() => document.documentElement.scrollWidth);
  expect(widest).toBeLessThanOrEqual(375);
  // the four stat tiles sit as a compact 2x2 grid, not stacked full-width
  const tiles = teacher.getByRole("group", { name: "Class progress" }).locator(".tile");
  const boxes = await Promise.all([0, 1, 2, 3].map(async (i) => (await tiles.nth(i).boundingBox())!));
  expect(boxes[0].y).toBe(boxes[1].y);
  expect(boxes[2].y).toBe(boxes[3].y);
  expect(boxes[2].y).toBeGreaterThan(boxes[0].y);
  expect(boxes[3].y + boxes[3].height - boxes[0].y).toBeLessThan(240);
});

test("threat: students reach nothing of the class's, the teacher's or another's", async ({ browser }) => {
  const student = await as(browser, "Student");
  const teacher = await as(browser, "Teacher");
  const ID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
  const html = async (path: string) => (await teacher.request.get(path)).text();

  // Real ids, from the Teacher's own pages: a draft Subject with a draft Exercise and a published Lesson, and a draft Lesson in a published Subject
  const catalogPage = await html("/teacher/catalog");
  const hiddenId = new RegExp(`/teacher/catalog/(${ID})"[^>]*>[^<]*Hidden draft`).exec(catalogPage)?.[1]
    ?? new RegExp(`Hidden draft[\\s\\S]*?/teacher/catalog/(${ID})`).exec(catalogPage)![1];
  const cellId = new RegExp(`/teacher/catalog/(${ID})"[^>]*>[^<]*Cell Biology`).exec(catalogPage)?.[1]
    ?? new RegExp(`Cell Biology[\\s\\S]*?/teacher/catalog/(${ID})`).exec(catalogPage)![1];
  const hiddenPage = await html(`/teacher/catalog/${hiddenId}`);
  const draftExercise = new RegExp(`/exercises/(${ID})`).exec(hiddenPage)![1];
  const secretLesson = new RegExp(`/api/catalog/lessons/(${ID})`).exec(hiddenPage)![1];
  const cellPage = await html(`/teacher/catalog/${cellId}`);
  const draftLesson = [...cellPage.matchAll(new RegExp(`id="lesson-(${ID})"[^>]*aria-label="Lesson: ([^"]*)"`, "g"))].find((m) => m[2].includes("Osmosis"))![1];

  // a Student cannot open ClassProgress
  expect((await student.request.get("/teacher/progress")).status()).toBe(404);

  // a Student's request to publish, edit or delete catalog content returns 403, for real ids
  const json = (url: string, data = {}) => student.request.post(url, { data, headers: { "content-type": "application/json" } });
  const form = (url: string, data: Record<string, string>) => student.request.post(url, { form: data });
  expect((await json("/api/catalog/subjects", { title: "Mine", level: "" })).status()).toBe(403);
  expect((await json(`/api/catalog/subjects/${hiddenId}/publish`)).status()).toBe(403);
  expect((await form(`/api/catalog/subjects/${hiddenId}`, { title: "Mine now", level: "" })).status()).toBe(403);
  expect((await form(`/api/catalog/exercises/${draftExercise}`, { title: "Mine now", subject: hiddenId })).status()).toBe(403);
  expect((await form(`/api/catalog/exercises/${draftExercise}`, { action: "publish", subject: hiddenId })).status()).toBe(403);
  expect((await form(`/api/catalog/exercises/${draftExercise}`, { action: "delete", subject: hiddenId })).status()).toBe(403);
  expect((await form(`/api/catalog/lessons/${draftLesson}`, { title: "Mine now", body: "" })).status()).toBe(403);
  // ...and nothing changed: the draft Exercise is still there for the Teacher
  expect(await html(`/teacher/catalog/${hiddenId}`)).toContain(draftExercise);

  // a Student's request for an unpublished Subject, Lesson or Exercise returns 404; preview mode changes nothing
  for (const suffix of ["", "?preview=1"]) {
    expect((await student.request.get(`/catalog/${hiddenId}${suffix}`)).status()).toBe(404);
    expect((await student.request.get(`/catalog/${hiddenId}/exercises/${draftExercise}${suffix}`)).status()).toBe(404);
    expect((await student.request.get(`/catalog/${hiddenId}/lessons/${secretLesson}${suffix}`)).status()).toBe(404);
    expect((await student.request.get(`/catalog/${cellId}/lessons/${draftLesson}${suffix}`)).status()).toBe(404);
  }
  // a Media file opens only through a link made on a page the person could open: a bare request gets 404
  // (a real Media id, taken from the Teacher's Media page, so a 404 means the file is protected, not that the id is unknown)
  const mediaIds = [...(await html("/teacher/media")).matchAll(/id="viz-([0-9a-f-]{36})"/g)].map((m) => m[1]);
  expect(mediaIds.length).toBeGreaterThan(0);
  for (const id of mediaIds) {
    expect((await student.request.get(`/media/${id}`)).status()).toBe(404);
    expect((await student.request.get(`/media/${id}?t=forged`)).status()).toBe(404);
  }

  // A Student's request for another Student's conversation is in e2e/questions.spec.ts.

  // a Student's request to remove a Student from the Class returns 403, for a real Student id (their own),
  // and nothing is removed: the Student is still signed in and still on the Teacher's roster
  const studentId = await ownId(student);
  const removal = await student.request.post(`/api/roster/${studentId}/remove`, { form: {}, maxRedirects: 0 });
  expect(removal.status()).toBe(403);
  expect((await student.request.get("/catalog")).status()).toBe(200);
  expect(await html("/teacher/roster")).toContain(`/teacher/roster?remove=${studentId}`);

  // nobody signed in gets no figures either
  const stranger = await browser.newContext();
  const res = await stranger.request.get("/teacher/progress", { maxRedirects: 0 });
  expect([307, 302, 303, 404]).toContain(res.status());
});
