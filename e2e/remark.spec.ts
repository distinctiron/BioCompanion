import { test, expect, type Browser, type Page } from "@playwright/test";

const RUN = Date.now();

async function as(browser: Browser, role: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/__check/sign-in?role=${role}`);
  return page;
}

async function newSubject(teacher: Page, subject: string) {
  await teacher.goto("/teacher/catalog");
  await teacher.getByLabel("Subject title").fill(subject);
  await teacher.getByRole("button", { name: "Create subject" }).click();
  await teacher.getByLabel("Module name").fill("Water");
  await teacher.getByRole("button", { name: "Add module" }).click();
  await teacher.getByRole("button", { name: "Publish", exact: true }).click();
  await teacher.getByRole("region", { name: "Module 1: Water" }).getByRole("link", { name: "Add exercise" }).click();
}

/** Teacher, on a new Exercise form: a short answer with a Model answer, published. */
async function writeShortAnswer(teacher: Page, title: string, modelAnswer: string) {
  await teacher.getByRole("combobox", { name: /^Type/ }).selectOption({ label: "Short answer" });
  await teacher.getByLabel("Exercise title").fill(title);
  await teacher.getByLabel("Prompt").fill(`${title}: what happens?`);
  await teacher.getByLabel("Points").fill("2");
  await teacher.getByRole("button", { name: "Publish exercise" }).click();
  await teacher.getByLabel("Model answer", { exact: true }).fill(modelAnswer);
  await teacher.getByRole("button", { name: "Publish exercise" }).click();
}

/** Teacher, on the Edit page of a published Exercise: correct the Model answer and publish it again. */
async function correctModelAnswer(teacher: Page, modelAnswer: string) {
  await teacher.getByRole("textbox", { name: /^Model answer/ }).fill(modelAnswer);
  await teacher.getByRole("button", { name: "Save draft" }).click();
  await expect(teacher.getByText("Unpublished changes")).toBeVisible();
  await teacher.getByRole("button", { name: "Publish exercise", exact: true }).click();
  await expect(teacher.getByText("Unpublished changes")).toHaveCount(0);
}

async function editExercise(teacher: Page, subjectPage: string, title: string) {
  await teacher.goto(subjectPage);
  await teacher.getByRole("link", { name: new RegExp(title) }).first().click();
  await expect(teacher.getByRole("heading", { name: `Edit exercise: ${title}` })).toBeVisible();
}

async function openExercise(student: Page, subject: string, exercise: string) {
  await student.goto("/catalog");
  await student.getByRole("link", { name: `Open subject: ${subject}` }).click();
  const mod = student.locator("details", { hasText: "Water" });
  await mod.locator("summary").click();
  await mod.getByRole("link", { name: new RegExp(exercise) }).click();
}

test("Publishing a corrected Answer key re-marks an earlier Attempt, and the Score follows (Teacher, Student)", async ({ browser }) => {
  const subject = `Remark MC ${RUN}`;
  const teacher = await as(browser, "Teacher");
  await newSubject(teacher, subject);
  // the Teacher publishes with the wrong option marked right
  await teacher.getByLabel("Exercise title").fill("Uptake check");
  await teacher.getByLabel("Prompt").fill("Which one takes up water?");
  await teacher.getByLabel("Option A", { exact: true }).fill("Root hair");
  await teacher.getByLabel("Option B", { exact: true }).fill("Petal");
  await teacher.getByLabel("Right answer B").check();
  await teacher.getByRole("button", { name: "Publish exercise" }).click();

  const student = await as(browser, "Student");
  await openExercise(student, subject, "Uptake check");
  await student.getByRole("radio", { name: "Root hair" }).check();
  await student.getByRole("button", { name: "Check answer" }).click();
  const result = student.getByRole("region", { name: "Your result" });
  await expect(result).toContainText("Score: 0%");

  // saving the correction alone changes nothing for the Student
  await teacher.getByLabel("Right answer A").check();
  await teacher.getByRole("button", { name: "Save draft" }).click();
  await student.reload();
  await expect(result).toContainText("Score: 0%");

  // publishing it re-marks the earlier Attempt: the Score and Progress follow
  await teacher.getByRole("button", { name: "Publish exercise", exact: true }).click();
  await expect(teacher.getByText("Unpublished changes")).toHaveCount(0);
  await student.reload();
  await expect(result).toContainText("Score: 100%");
  await expect(result).toContainText("✓ Correct");
  await student.goto("/progress");
  await expect(student.getByRole("group", { name: "Module 1: Water" }).getByRole("listitem").filter({ hasText: "Uptake check" })).toContainText("100%");
});

test("A corrected Model answer sends short answers back to the AI, Awaiting marking until done; the Teacher's decision on a Flag stands", async ({ browser }) => {
  const subject = `Remark SA ${RUN}`;
  const teacher = await as(browser, "Teacher");
  await newSubject(teacher, subject);
  await writeShortAnswer(teacher, "Walls", "Osmosis through root hairs");
  const subjectPage = teacher.url().split("/exercises/")[0];
  await teacher.goto(subjectPage);
  await teacher.getByRole("region", { name: "Module 1: Water" }).getByRole("link", { name: "Add exercise" }).click();
  await writeShortAnswer(teacher, "Pumps", "Osmosis through root hairs");

  const student = await as(browser, "Student");
  const answer = async (title: string, text: string) => {
    await openExercise(student, subject, title);
    await student.getByLabel("Your answer").fill(text);
    await student.getByRole("button", { name: "Check answer" }).click();
    await expect(student.getByRole("region", { name: "Your result" })).toContainText("Marked by AI");
  };
  const result = student.getByRole("region", { name: "Your result" });
  await answer("Walls", "Cell wall gives shape");
  await expect(result).toContainText("Score: 0%");
  // the second answer is flagged, and the Teacher changes its mark to 2 of 2
  await answer("Pumps", "Nothing at all");
  await student.getByRole("button", { name: "Flag this mark as wrong" }).click();
  await teacher.goto("/teacher/flagged");
  await teacher.getByRole("link", { name: "Pumps" }).click();
  const card = teacher.getByRole("region", { name: "Pumps" });
  await card.getByLabel("New mark").selectOption({ label: "2 of 2" });
  await card.getByLabel("Comment to the student (anonymous)").fill("Fair point");
  await card.getByRole("button", { name: "Change mark" }).click();

  // the Teacher corrects both Model answers while the AI is down
  await student.request.post("/__check/ai", { data: { main: "down" } });
  try {
    await editExercise(teacher, subjectPage, "Walls");
    await correctModelAnswer(teacher, "Cell wall gives shape and support");
    await editExercise(teacher, subjectPage, "Pumps");
    await correctModelAnswer(teacher, "Cell wall gives shape and support");
    await openExercise(student, subject, "Walls");
    await expect(result).toContainText("Awaiting marking");
    await expect(result).not.toContainText("Score:");
    // the mark the Teacher set on the flagged one is kept: no waiting, still 100%
    await openExercise(student, subject, "Pumps");
    await expect(result).toContainText("Mark changed by teacher");
    await expect(result).toContainText("Fair point");
    await expect(result).toContainText("100%");
    await expect(result).not.toContainText("Awaiting marking");
  } finally {
    await student.request.post("/__check/ai", { data: { main: "up" } });
  }
  // with the AI back, the marking job settles it against the corrected Model answer
  expect((await student.request.get("/api/jobs/mark-awaiting")).status()).toBe(200);
  await openExercise(student, subject, "Walls");
  await expect(result).toContainText("Marked by AI");
  await expect(result).toContainText("Score: 50%");
  await expect(result).not.toContainText("Awaiting marking");
});
