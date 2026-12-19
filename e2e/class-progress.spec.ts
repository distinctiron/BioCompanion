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

  const people: { first: string; last: string; email: string; page: Page }[] = [];
  const answers = ["The wrong one", "The wrong one", "The right one", "The right one", "The right one"];
  for (let i = 0; i < 5; i++) {
    const first = `Zephyrine${i}`;
    const last = `Quillfeather${RUN}`;
    const email = `zq${i}-${RUN}@school.example`;
    const page = await newStudent(browser, link, first, last, email);
    people.push({ first, last, email, page });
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
  // 2. See where the class is struggling (page ClassProgress): latest Attempts are right, right, wrong... see answers
  await expect(row()).not.toContainText("Hidden");
  // latest Attempts: 4 right (first Student's retry counts), 1 wrong -> 80%; one retry over 5 Students -> 0.2
  await expect(row().getByRole("cell").nth(1)).toHaveText("80%");
  await expect(row().getByRole("cell").nth(2)).toHaveText("80%");
  await expect(row().getByRole("cell").nth(3)).toHaveText(/^\d+%$/);
  await expect(row().getByRole("cell").nth(4)).toHaveText("0.2");
  await expect(teacher.getByRole("region", { name: subject }).getByRole("row", { name: new RegExp(`^${subject}`) })).toContainText("80%");
  const struggling = teacher.getByRole("region", { name: "Where the class struggles" });
  await expect(struggling.getByRole("row", { name: /Energy flow check/ })).toContainText(subject);
  await expect(struggling.getByRole("row", { name: /Energy flow check/ })).toContainText("Struggling");

  // No response contains a Student's name or email, or a per-Student row
  const body = await (await teacher.request.get("/teacher/progress")).text();
  for (const p of people) {
    expect(body).not.toContain(p.first);
    expect(body).not.toContain(p.last);
    expect(body).not.toContain(p.email);
  }
  const text = await teacher.locator("body").innerText();
  expect(text).not.toMatch(/Quillfeather|Zephyrine|@school\.example/);

  // Phone width: the page still reads
  await teacher.setViewportSize({ width: 375, height: 800 });
  await expect(teacher.getByRole("heading", { name: "Class progress", level: 1 })).toBeVisible();
  const widest = await teacher.evaluate(() => document.documentElement.scrollWidth);
  expect(widest).toBeLessThanOrEqual(375);
});

test("threat: students reach nothing of the class's, the teacher's or another's", async ({ browser }) => {
  const student = await as(browser, "Student");
  // a Student cannot open ClassProgress
  expect((await student.request.get("/teacher/progress")).status()).toBe(404);
  // a Student's request to publish, edit or delete catalog content returns 403
  const post = (url: string, data = {}) => student.request.post(url, { data, headers: { "content-type": "application/json" } });
  expect((await post("/api/catalog/subjects", { title: "Mine", level: "" })).status()).toBe(403);
  const anyId = "00000000-0000-4000-8000-000000000001";
  expect((await post(`/api/catalog/subjects/${anyId}/publish`)).status()).toBe(403);
  expect((await post(`/api/catalog/subjects/${anyId}`, { title: "x" })).status()).toBe(403);
  expect((await post(`/api/catalog/exercises/${anyId}`, { title: "x" })).status()).toBe(403);
  // a Student's request for an unpublished lesson or exercise returns 404
  const teacher = await as(browser, "Teacher");
  await teacher.goto("/teacher/catalog");
  const hidden = await teacher.getByRole("link", { name: /Hidden draft/ }).first().getAttribute("href");
  const subjectId = hidden!.split("/").filter(Boolean).pop()!;
  expect((await student.request.get(`/catalog/${subjectId}`)).status()).toBe(404);
  expect((await student.request.get(`/catalog/${subjectId}/exercises/${anyId}`)).status()).toBe(404);
  expect((await student.request.get(`/catalog/${subjectId}/lessons/${anyId}`)).status()).toBe(404);
  // nobody signed in gets no figures either
  const stranger = await browser.newContext();
  const res = await stranger.request.get("/teacher/progress", { maxRedirects: 0 });
  expect([307, 302, 303, 404]).toContain(res.status());
});
