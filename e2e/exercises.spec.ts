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
    "Quick knowledge check", "Multiple choice", "Label the diagram", "Short answer",
    "Ordering", "Visualization-based (not available yet)", "Simulation (not available yet)",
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

// The three types with several scored parts. They sit in this file, after the tests above: the seeded Student is shared, and the
// totals on Progress that those tests read would change if these ran beside them.
/** Teacher: a published Subject "Kinds" with one Module "Plants" and three Exercises, one of each new type. */
async function writeKinds(teacher: Page) {
  await teacher.goto("/teacher/catalog");
  await teacher.getByLabel("Subject title").fill("Kinds");
  await teacher.getByRole("button", { name: "Create subject" }).click();
  await teacher.getByLabel("Module name").fill("Plants");
  await teacher.getByRole("button", { name: "Add module" }).click();
  await teacher.getByRole("button", { name: "Publish", exact: true }).click();
  const start = async (type: string, title: string) => {
    await teacher.getByRole("region", { name: "Module 1: Plants" }).getByRole("group", { name: "Exercises: Plants" }).getByRole("link", { name: "Add exercise" }).click();
    await teacher.getByRole("combobox", { name: /^Type/ }).selectOption({ label: type });
    await teacher.getByLabel("Exercise title").fill(title);
    await teacher.getByLabel("Prompt").fill(`${title}: do it`);
  };
  const publish = async () => {
    await teacher.getByRole("button", { name: "Publish exercise" }).click();
    await expect(teacher.getByText("Published", { exact: true }).first()).toBeVisible();
    await teacher.getByRole("link", { name: "Kinds" }).click();
  };

  // Knowledge check: only its own settings are shown
  await start("Quick knowledge check", "Plant quiz");
  await expect(teacher.getByLabel("Step 1")).toBeHidden();
  await expect(teacher.getByLabel("Option A", { exact: true })).toBeHidden();
  await teacher.getByLabel("Question 1", { exact: true }).fill("Plants make oxygen.");
  await teacher.getByRole("radio", { name: "Right answer 1: True" }).check();
  await teacher.getByLabel("Question 2", { exact: true }).fill("Which organelle does photosynthesis?");
  await teacher.getByLabel("Format 2").selectOption("choice");
  await teacher.getByLabel("Choice A (Question 2)").fill("Chloroplast");
  await teacher.getByLabel("Choice B (Question 2)").fill("Nucleus");
  await teacher.getByRole("radio", { name: "Correct 2A" }).check();
  await publish();

  // Ordering
  await start("Ordering", "Water path");
  await expect(teacher.getByLabel("Question 1", { exact: true })).toBeHidden();
  await teacher.getByLabel("Step 1", { exact: true }).fill("Water enters the root");
  await teacher.getByLabel("Step 2", { exact: true }).fill("Water moves up the xylem");
  await teacher.getByLabel("Step 3", { exact: true }).fill("Water leaves the leaf");
  await publish();

  // Label the diagram: a refused save keeps what was typed, then the spots are marked on the picture
  await start("Label the diagram", "Label the membrane picture");
  await teacher.getByRole("combobox", { name: "Visualization", exact: true }).selectOption({ label: "Particles crossing a membrane" });
  await teacher.getByLabel("Label 1", { exact: true }).fill("Left spot");
  await teacher.getByRole("button", { name: "Publish exercise" }).click();
  await expect(teacher.locator(".alert.error")).toContainText("give every label a spot");
  await expect(teacher.getByLabel("Label 1", { exact: true })).toHaveValue("Left spot");
  const board = teacher.locator(".spot-board img");
  const mark = async (n: number, fx: number, fy: number) => {
    await teacher.getByRole("button", { name: `Mark spot for label ${n}` }).click();
    await board.scrollIntoViewIfNeeded();
    const box = (await board.boundingBox())!;
    await teacher.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
  };
  await mark(1, 0.25, 0.3);
  await teacher.getByRole("button", { name: "Add label" }).click();
  await teacher.getByLabel("Label 2", { exact: true }).fill("Right spot");
  await mark(2, 0.75, 0.7);
  await expect(teacher.getByText("Spot marked")).toHaveCount(2);
  await publish();
}

test("Complete an interactive exercise (Student): knowledge check, ordering and label the diagram, with partial credit", async ({ browser }) => {
  test.setTimeout(150_000);
  await writeKinds(await as(browser, "Teacher"));
  const student = await as(browser, "Student");
  const pages: string[] = [];
  student.on("response", async (r) => { if (r.url().includes("/exercises/") && r.request().resourceType() === "document") pages.push(await r.text().catch(() => "")); });
  // 1. Open a subject (page SubjectDetail)
  await student.getByRole("link", { name: "Open subject: Kinds" }).click();
  const plants = student.locator("details", { hasText: "Plants" });
  await plants.locator("summary").click();
  const row = (title: string) => plants.getByRole("listitem").filter({ hasText: title });
  await expect(row("Plant quiz")).toContainText("Quick knowledge check");
  await expect(row("Water path")).toContainText("Ordering");
  await expect(row("Label the membrane picture")).toContainText("Label the diagram");
  const open = async (title: string) => {
    await student.goto("/catalog");
    await student.getByRole("link", { name: "Open subject: Kinds" }).click();
    await student.locator("details", { hasText: "Plants" }).locator("summary").click();
    await student.locator("details", { hasText: "Plants" }).getByRole("link", { name: new RegExp(title) }).click();
    await expect(student.getByRole("heading", { name: `Exercise: ${title}`, level: 1 })).toBeVisible();
  };
  const result = student.getByRole("region", { name: "Your result" });

  // 2-3. Knowledge check: one of two parts right is 50%
  await plants.getByRole("link", { name: /Plant quiz/ }).click();
  await expect(student.getByRole("heading", { name: "Exercise: Plant quiz", level: 1 })).toBeVisible();
  await student.getByRole("button", { name: "Check answer" }).click();
  await expect(student.getByText("Choose an answer first.")).toBeVisible();
  await student.getByRole("group", { name: /1\. Plants make oxygen/ }).getByRole("radio", { name: "True" }).check();
  await student.getByRole("group", { name: /2\. Which organelle/ }).getByRole("radio", { name: "Nucleus" }).check();
  await student.getByRole("button", { name: "Check answer" }).click();
  await expect(result).toContainText("Score: 50%");
  await expect(result.getByRole("listitem")).toHaveText([/Plants make oxygen.*✓ Correct/, /Which organelle.*✗ Incorrect/]);
  await expect(result).toContainText("The correct answers are not shown");
  await student.getByRole("group", { name: /2\. Which organelle/ }).getByRole("radio", { name: "Chloroplast" }).check();
  await student.getByRole("group", { name: /1\. Plants make oxygen/ }).getByRole("radio", { name: "True" }).check();
  await student.getByRole("button", { name: "Try again" }).click();
  await expect(result).toContainText("Score: 100%");

  // Ordering: the steps come mixed up; two in the right place of three is not a full mark
  await open("Water path");
  const place: Record<string, string> = { "Water enters the root": "1", "Water moves up the xylem": "2", "Water leaves the leaf": "3" };
  const selects = student.getByRole("combobox");
  const names = await selects.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")!));
  expect(names.map((n) => n.replace("Place of ", ""))).not.toEqual(Object.keys(place));
  for (const n of names) await student.getByLabel(n, { exact: true }).selectOption(place[n.replace("Place of ", "")]);
  await student.getByRole("button", { name: "Check answer" }).click();
  await expect(result).toContainText("Score: 100%");
  const [a, b] = names;
  for (const n of names.slice(2)) await student.getByLabel(n, { exact: true }).selectOption(place[n.replace("Place of ", "")]);
  await student.getByLabel(a, { exact: true }).selectOption(place[b.replace("Place of ", "")]);
  await student.getByLabel(b, { exact: true }).selectOption(place[a.replace("Place of ", "")]);
  await student.getByRole("button", { name: "Try again" }).click();
  await expect(result).toContainText("Score: 33%");

  // Label the diagram: drag each label onto its spot; one near, one far
  await open("Label the membrane picture");
  const img = student.locator(".spot-board img");
  const drop = async (label: string, fx: number, fy: number) => {
    const chip = student.getByRole("button", { name: new RegExp(`^${label}:`) });
    await chip.scrollIntoViewIfNeeded();
    const c = (await chip.boundingBox())!;
    await student.mouse.wheel(0, 0);
    const box = (await img.boundingBox())!;
    await student.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await student.mouse.down();
    await student.mouse.move(box.x + box.width * fx, box.y + box.height * fy, { steps: 6 });
    await student.mouse.up();
  };
  await drop("Left spot", 0.26, 0.31);
  await drop("Right spot", 0.2, 0.2);
  await expect(student.getByRole("button", { name: /Left spot: placed/ })).toBeVisible();
  await student.getByRole("button", { name: "Check answer" }).click();
  await expect(result).toContainText("Score: 50%");
  await expect(result.getByRole("listitem")).toHaveText([/Left spot.*✓ Correct/, /Right spot.*✗ Incorrect/]);
  await drop("Left spot", 0.24, 0.29);
  await drop("Right spot", 0.76, 0.69);
  await student.getByRole("button", { name: "Try again" }).click();
  await expect(result).toContainText("Score: 100%");

  // 4. See progress (page Progress): the latest of each counts
  await student.getByRole("link", { name: "See progress" }).click();
  await expect(student.getByRole("heading", { name: "Your progress", level: 1 })).toBeVisible();
  for (const t of ["Plant quiz", "Water path", "Label the membrane picture"]) await expect(student.getByText(t).first()).toBeVisible();
  await expect(student.getByText("33%").first()).toBeVisible();

  // The Exercise pages' data held no answers, no order and no positions
  const all = pages.join("\n");
  expect(all).toContain("Water path");
  expect(all).not.toMatch(/\\?"correct\\?"|labelX|0\.2[0-9]{3}|0\.7[0-9]{3}|0\.3000/);
});
