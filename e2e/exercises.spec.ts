import { test, expect, type Browser, type Page } from "@playwright/test";

async function as(browser: Browser, role: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/__check/sign-in?role=${role}`);
  return page;
}

/** Teacher: a published Subject with one Module (page CatalogEditor). */
async function newSubject(teacher: Page, title: string, module: string) {
  await teacher.goto("/teacher/catalog");
  await teacher.getByLabel("Subject title").fill(title);
  await teacher.getByRole("button", { name: "Create subject" }).click();
  await teacher.getByLabel("Module name").fill(module);
  await teacher.getByRole("button", { name: "Add module" }).click();
  await teacher.getByRole("button", { name: "Publish", exact: true }).click();
}

/** Teacher: write a multiple choice Exercise from a "Add exercise" link; the right option is the first. */
async function writeExercise(teacher: Page, title: string, extra: { publish?: boolean } = {}) {
  await teacher.getByLabel("Exercise title").fill(title);
  await teacher.getByLabel("Prompt").fill(`${title}: which one is right?`);
  await teacher.getByLabel("Option A", { exact: true }).fill("The right one");
  await teacher.getByLabel("Option B", { exact: true }).fill("The wrong one");
  await teacher.getByLabel("Right answer A").check();
  await teacher.getByLabel("Correct feedback", { exact: true }).fill("Well done");
  await teacher.getByLabel("Incorrect feedback").fill("Look again");
  await teacher.getByRole("button", { name: extra.publish ? "Publish exercise" : "Save draft" }).click();
}

test("Add an interactive exercise (Teacher)", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  // 1. Open the catalog editor (page CatalogEditor)
  await teacher.getByLabel("Subject title").fill("Botany");
  await teacher.getByRole("button", { name: "Create subject" }).click();
  await teacher.getByLabel("Module name").fill("Roots");
  await teacher.getByRole("button", { name: "Add module" }).click();
  await teacher.getByRole("form", { name: "Add lesson: Roots" }).getByLabel("Lesson title").fill("Water uptake");
  await teacher.getByRole("form", { name: "Add lesson: Roots" }).getByRole("button", { name: "Add lesson" }).click();
  await teacher.getByRole("region", { name: "Module 1: Roots" }).getByRole("group", { name: "Exercises: Roots" }).getByRole("link", { name: "Add exercise" }).click();
  // 2. Choose an exercise type and write it (page ExerciseEditor)
  await expect(teacher.getByRole("heading", { name: "Write exercise", level: 1 })).toBeVisible();
  const type = teacher.getByRole("combobox", { name: /^Type/ });
  await expect(type.locator("option")).toHaveText([
    "Quick knowledge check (not available yet)", "Multiple choice", "Label the diagram (not available yet)", "Short answer",
    "Ordering (not available yet)", "Visualization-based (not available yet)", "Simulation (not available yet)",
  ]);
  await type.selectOption({ label: "Multiple choice" });
  await teacher.getByLabel("Exercise title").fill("Root check");
  await teacher.getByLabel("Instructions").fill("Pick one.");
  await teacher.getByLabel("Prompt").fill("What do roots take up?");
  // 3. Tie it to a module or lesson (page ExerciseEditor)
  await expect(teacher.getByRole("combobox", { name: /^Module/ })).toHaveValue(/.+/);
  await expect(teacher.getByRole("combobox", { name: /^Module/ })).toContainText("Module 1: Roots");
  await expect(teacher.getByRole("combobox", { name: /^Lesson/ })).toHaveValue(""); // whole module
  // 4. Configure the chosen type's settings (page ExerciseEditor): exactly one option is marked right
  await teacher.getByLabel("Option A", { exact: true }).fill("Water");
  await teacher.getByLabel("Option B", { exact: true }).fill("Sunlight");
  await teacher.getByRole("button", { name: "Save draft" }).click();
  // the save is refused with a message in the page, and what was typed is kept
  await expect(teacher.locator(".alert.error")).toContainText("Mark exactly one option as the right one");
  await expect(teacher.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(teacher.getByLabel("Exercise title")).toHaveValue("Root check");
  await expect(teacher.getByLabel("Prompt")).toHaveValue("What do roots take up?");
  await expect(teacher.getByLabel("Option A", { exact: true })).toHaveValue("Water");
  await expect(teacher.getByLabel("Option B", { exact: true })).toHaveValue("Sunlight");
  await teacher.getByLabel("Right answer A").check();
  await teacher.getByRole("button", { name: "Save draft" }).click();
  await expect(teacher.getByRole("heading", { name: "Edit exercise: Root check" })).toBeVisible();
  await expect(teacher.getByText("Draft", { exact: true }).first()).toBeVisible();
  // 5. A simulation is built on SimulationBuilder: here Simulation is not yet offered
  await expect(teacher.getByRole("combobox", { name: /^Type/ }).locator("option", { hasText: "Simulation" })).toBeDisabled();
  // 6. Questions are written here too, as the Prompt: kept on save
  await expect(teacher.getByLabel("Prompt")).toHaveValue("What do roots take up?");
  await expect(teacher.getByLabel("Right answer A")).toBeChecked();
  // Publish: the Module Exercise publishes on its own; unpublish and delete are audited
  await teacher.getByRole("button", { name: "Publish exercise" }).click();
  await expect(teacher.getByText("Published", { exact: true }).first()).toBeVisible();
  await teacher.getByRole("button", { name: "Unpublish exercise" }).click();
  await teacher.getByRole("button", { name: "Publish exercise" }).click();
  await teacher.getByRole("button", { name: "Unpublish exercise" }).click();
  await teacher.getByRole("button", { name: "Delete exercise" }).click();
  await expect(teacher.getByRole("heading", { name: /Edit subject: Botany/ })).toBeVisible();
  const history = teacher.getByRole("list", { name: "Exercise history" }).getByRole("listitem");
  await expect(history).toHaveText([/Published: Root check/, /Unpublished: Root check/, /Published: Root check/, /Unpublished: Root check/, /Deleted: Root check/]);
  await expect(teacher.getByRole("link", { name: "Root check" })).toHaveCount(0);
  // A Lesson Exercise publishes with its Lesson
  await teacher.getByRole("group", { name: "Exercises: Water uptake" }).getByRole("link", { name: "Add exercise" }).click();
  await expect(teacher.getByRole("combobox", { name: /^Lesson/ })).toContainText("Water uptake");
  await expect(teacher.getByText("This exercise is published with its lesson.")).toBeVisible();
  await expect(teacher.getByRole("button", { name: "Publish exercise" })).toHaveCount(0);
  await writeExercise(teacher, "Uptake check");
  await teacher.getByRole("link", { name: "Botany" }).click();
  const row = teacher.getByRole("group", { name: "Exercises: Water uptake" }).getByRole("listitem");
  await expect(row).toContainText("Draft");
  await teacher.getByRole("form", { name: "Lesson: Water uptake" }).getByRole("button", { name: "Publish lesson" }).click();
  await expect(teacher.getByRole("group", { name: "Exercises: Water uptake" }).getByRole("listitem")).toContainText("Published");
});

test("Complete an interactive exercise (Student)", async ({ browser }) => {
  const student = await as(browser, "Student");
  // 1. Open a subject (page SubjectDetail)
  await student.getByRole("link", { name: "Open subject: Cell Biology" }).click();
  const respiration = student.locator("details", { hasText: "Respiration" });
  await respiration.locator("summary").click();
  await expect(respiration.locator("summary")).toContainText("Not started");
  // each Exercise is listed with its type and a Start action
  const atpRow = respiration.getByRole("listitem").filter({ hasText: "Where is ATP made?" });
  await expect(atpRow).toContainText("Multiple choice");
  await expect(atpRow).toContainText("Start");
  // 2. Open an exercise (page Exercise)
  await respiration.getByRole("link", { name: /Where is ATP made/ }).click();
  await expect(student.getByRole("heading", { name: "Exercise: Where is ATP made?", level: 1 })).toBeVisible();
  // 3. Run the exercise: a wrong Attempt first; the Score and which parts, never the answer
  await student.getByRole("button", { name: "Check answer" }).click();
  await expect(student.getByText("Choose an answer first.")).toBeVisible();
  await student.getByRole("radio", { name: "Nucleus" }).check();
  await student.getByLabel("Explain your reasoning").fill("It looks important");
  await student.getByRole("button", { name: "Check answer" }).click();
  const result = student.getByRole("region", { name: "Your result" });
  await expect(result).toContainText("Score: 0%");
  await expect(result).toContainText("✗ Incorrect");
  await expect(result).toContainText("Not this time.");
  await expect(result).toContainText("The correct answers are not shown");
  await expect(result).toContainText("It looks important"); // the Student's own reasoning, kept for them
  await expect(student.locator("input:checked")).toHaveCount(0);
  // retry: unlimited, the latest counts
  await student.getByRole("radio", { name: "Mitochondrion" }).check();
  await student.getByRole("button", { name: "Try again" }).click();
  await expect(result).toContainText("Score: 100%");
  await expect(result).toContainText("✓ Correct");
  await expect(result).toContainText("Right: the mitochondrion.");
  // a lesson with an exercise: Done only when the exercise is
  await student.getByRole("link", { name: "Cell Biology" }).first().click();
  await student.locator("details", { hasText: "Cell structure" }).locator("summary").click();
  await student.getByRole("link", { name: /Organelles/ }).click();
  await expect(student.getByRole("heading", { name: "Organelles", level: 1 })).toBeVisible();
  await expect(student.getByText("In progress", { exact: true }).first()).toBeVisible();
  // an opened Lesson whose Exercise is not done yet: its Module is In progress too
  await student.getByRole("link", { name: "Cell Biology" }).first().click();
  const cellStructure = student.locator("details", { hasText: "Cell structure" });
  await expect(cellStructure.locator("summary")).toContainText("In progress");
  await cellStructure.locator("summary").click();
  await cellStructure.getByRole("link", { name: /Organelles/ }).click();
  await student.getByRole("link", { name: "Start exercise" }).click();
  await student.getByRole("radio", { name: "The nucleus" }).check();
  await student.getByRole("button", { name: "Check answer" }).click();
  await expect(student.getByRole("region", { name: "Your result" })).toContainText("Score: 100%");
  // 4. See progress (page Progress)
  await student.getByRole("link", { name: "See progress" }).click();
  await expect(student.getByRole("heading", { name: "Your progress", level: 1 })).toBeVisible();
  const cell = student.getByRole("region", { name: "Cell Biology" });
  await expect(cell.getByRole("group", { name: "Module 3: Respiration" })).toContainText("Done");
  await expect(cell.getByRole("group", { name: "Module 3: Respiration" })).toContainText("Exercise: Where is ATP made?100%");
  await expect(cell.getByRole("group", { name: "Module 1: Cell structure" })).toContainText("Lesson: OrganellesDone");
  await expect(cell.getByRole("group", { name: "Module 1: Cell structure" })).toContainText("Exercise: Quick check: organelle roles100%");
  await expect(cell.getByRole("group", { name: "Module 2: Membranes" })).toContainText("Not started");
  // with the seeded short answer the Student was marked "partly" on (50%)
  await expect(student.getByTestId("completed")).toHaveText("3");
  await expect(student.getByTestId("average")).toHaveText("83%");
  await expect(student.getByText("Subjects in progress")).toBeVisible();
  // the latest Attempts, newest first; one opens its Exercise to review
  const recent = student.getByRole("table", { name: "Recent attempts" });
  await expect(recent.getByRole("columnheader")).toHaveText(["Exercise", "Subject", "Score", "Date"]);
  await expect(recent.getByRole("row").nth(1)).toContainText("Quick check: organelle rolesCell Biology100%");
  await expect(recent.getByRole("row").nth(2)).toContainText("Where is ATP made?Cell Biology100%");
  await recent.getByRole("link", { name: "Where is ATP made?" }).click();
  await expect(student.getByRole("heading", { name: "Exercise: Where is ATP made?", level: 1 })).toBeVisible();
  await student.goBack();
  await student.getByRole("combobox", { name: "Period" }).selectOption({ label: "This week" });
  await student.getByRole("button", { name: "Show" }).click();
  await expect(student.getByTestId("completed")).toHaveText("3");
  // phone width
  await student.setViewportSize({ width: 390, height: 800 });
  await expect(student.getByRole("heading", { name: "Your progress" })).toBeVisible();
});

test("Publishing a new item in a Module makes it not Done again", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  await newSubject(teacher, "Ornithology", "Birds");
  const add = () => teacher.getByRole("group", { name: "Exercises: Birds" }).getByRole("link", { name: "Add exercise" }).click();
  await add();
  await writeExercise(teacher, "Beak check", { publish: true });
  const student = await as(browser, "Student");
  await student.getByRole("link", { name: "Open subject: Ornithology" }).click();
  await student.locator("details", { hasText: "Birds" }).locator("summary").click();
  await student.getByRole("link", { name: /Beak check/ }).click();
  await student.getByRole("radio", { name: "The right one" }).check();
  await student.getByRole("button", { name: "Check answer" }).click();
  await student.getByRole("link", { name: "Back to subject" }).click();
  await expect(student.locator("details", { hasText: "Birds" }).locator("summary")).toContainText("Done");
  await teacher.goto("/teacher/catalog");
  await teacher.getByRole("link", { name: "Ornithology" }).click();
  await add();
  await writeExercise(teacher, "Wing check", { publish: true });
  await student.reload();
  await expect(student.locator("details", { hasText: "Birds" }).locator("summary")).toContainText("In progress");
  await expect(student.getByText("Subject completion: 50%")).toBeVisible();
});

test("A Student keeps the published Exercise until the Teacher publishes the changes", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  await newSubject(teacher, "Mycology", "Fungi");
  await teacher.getByRole("group", { name: "Exercises: Fungi" }).getByRole("link", { name: "Add exercise" }).click();
  await writeExercise(teacher, "Spore check", { publish: true });
  await expect(teacher.getByText("Published", { exact: true }).first()).toBeVisible();
  await expect(teacher.getByText("Unpublished changes")).toHaveCount(0);
  const student = await as(browser, "Student");
  await student.getByRole("link", { name: "Open subject: Mycology" }).click();
  await student.locator("details", { hasText: "Fungi" }).locator("summary").click();
  await student.getByRole("link", { name: /Spore check/ }).click();
  await expect(student.getByRole("heading", { name: "Spore check: which one is right?" })).toBeVisible();
  // the Teacher corrects the prompt and the Answer key, and saves a draft
  await teacher.getByLabel("Prompt").fill("Which one is the spore?");
  await teacher.getByLabel("Right answer B").check();
  await teacher.getByRole("button", { name: "Save draft" }).click();
  await expect(teacher.getByLabel("Prompt")).toHaveValue("Which one is the spore?");
  await expect(teacher.getByText("Published", { exact: true }).first()).toBeVisible();
  await expect(teacher.getByText("Unpublished changes")).toBeVisible();
  await expect(teacher.getByText("Students see this exercise as last published.")).toBeVisible();
  // the Student still has the old prompt, and is scored against the published Answer key
  await student.reload();
  await expect(student.getByRole("heading", { name: "Spore check: which one is right?" })).toBeVisible();
  await expect(student.getByText("Which one is the spore?")).toHaveCount(0);
  await student.getByRole("radio", { name: "The right one" }).check();
  await student.getByRole("button", { name: "Check answer" }).click();
  await expect(student.getByRole("region", { name: "Your result" })).toContainText("Score: 100%");
  // published again: the Student gets the new prompt and the new Answer key
  await teacher.getByRole("button", { name: "Publish exercise", exact: true }).click();
  await expect(teacher.getByText("Unpublished changes")).toHaveCount(0);
  await student.reload();
  await expect(student.getByRole("heading", { name: "Which one is the spore?" })).toBeVisible();
  await student.getByRole("radio", { name: "The right one" }).check();
  await student.getByRole("button", { name: "Try again" }).click();
  await expect(student.getByRole("region", { name: "Your result" })).toContainText("Score: 0%");
});

test("A Student cannot read the answer from the page or send a score", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  await newSubject(teacher, "Chemistry", "Acids");
  await teacher.getByRole("group", { name: "Exercises: Acids" }).getByRole("link", { name: "Add exercise" }).click();
  await writeExercise(teacher, "Acid check", { publish: true });
  const student = await as(browser, "Student");
  await student.getByRole("link", { name: "Open subject: Chemistry" }).click();
  await student.locator("details", { hasText: "Acids" }).locator("summary").click();
  await student.getByRole("link", { name: /Acid check/ }).click();
  await expect(student.getByRole("heading", { name: "Exercise: Acid check" })).toBeVisible();
  const url = student.url();
  const html = await (await student.request.get(url)).text();
  // the page data holds the question and the option texts, and no sign of which is right
  expect(html).toContain("Acid check: which one is right?");
  expect(html).toContain("The right one");
  expect(html).toContain("The wrong one");
  expect(html).not.toMatch(/"correct"|correct\\?":|isCorrect|answerKey|answer_key|checked/i);
  expect(html).not.toContain("Well done"); // feedback comes only with a result
  expect(html).not.toContain("Look again");
  // a request carrying score=100 with a wrong answer is stored as wrong
  const posted = await student.request.post(url.replace(/\/catalog\/([^/]+)\/exercises\/([^/?]+).*/, "/api/exercises/$2/attempts"), {
    form: { choice: "1", score: "100", points: "1", correct: "true" },
    maxRedirects: 0,
  });
  expect(posted.status()).toBe(303);
  await student.goto(url);
  const result = student.getByRole("region", { name: "Your result" });
  await expect(result).toContainText("Score: 0%");
  await expect(result).toContainText("✗ Incorrect");
  await expect(result).toContainText("Look again");
  await expect(result).not.toContainText("The right one");
  await student.goto("/progress");
  await expect(student.getByRole("group", { name: "Module 1: Acids" })).toContainText("Exercise: Acid check0%");
  // a Student cannot use the Teacher's editing actions
  const forbidden = await student.request.post("/api/catalog/exercises/new", { form: { title: "x" }, maxRedirects: 0 });
  expect(forbidden.status()).toBe(403);
});
