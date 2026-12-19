import { test, expect, type Browser, type Page } from "@playwright/test";

async function as(browser: Browser, role: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/__check/sign-in?role=${role}`);
  return page;
}

/** Drags on the marking surface from one point to another, given as fractions of it. */
async function drag(page: Page, from: [number, number], to: [number, number]) {
  await page.getByRole("group", { name: "Marking surface" }).scrollIntoViewIfNeeded();
  const box = (await page.getByRole("group", { name: "Marking surface" }).boundingBox())!;
  const at = ([x, y]: [number, number]) => ({ x: box.x + box.width * x, y: box.y + box.height * y });
  await page.mouse.move(at(from).x, at(from).y);
  await page.mouse.down();
  await page.mouse.move(at(to).x, at(to).y, { steps: 5 });
  await page.mouse.up();
}

/** Marks the area, trying again until the page has loaded the picture and is ready for the mouse. */
async function markArea(page: Page) {
  await expect(async () => {
    await drag(page, [0.1, 0.1], [0.5, 0.5]);
    await expect(page.getByText("Area marked", { exact: true })).toBeVisible({ timeout: 1000 });
  }).toPass();
}

/** Teacher: a published Subject with one Module, then a visualization-based Exercise in it (pages CatalogEditor, ExerciseEditor). */
async function writeVisualizationExercise(teacher: Page, subject: string, module: string, title: string) {
  await teacher.goto("/teacher/catalog");
  await teacher.getByLabel("Subject title").fill(subject);
  await teacher.getByRole("button", { name: "Create subject" }).click();
  await teacher.getByLabel("Module name").fill(module);
  await teacher.getByRole("button", { name: "Add module" }).click();
  await teacher.getByRole("button", { name: "Publish", exact: true }).click();
  await teacher.getByRole("group", { name: `Exercises: ${module}` }).getByRole("link", { name: "Add exercise" }).click();
  await teacher.getByRole("combobox", { name: /^Type/ }).selectOption({ label: "Visualization-based" });
  await teacher.getByLabel("Exercise title").fill(title);
  await teacher.getByLabel("Prompt").fill("Click where the particles cross the membrane.");
  await teacher.getByRole("combobox", { name: "Visualization" }).selectOption({ label: "Particles crossing a membrane" });
  await expect(teacher.getByText("No area marked yet")).toBeVisible();
  await markArea(teacher);
  const one = teacher.getByRole("group", { name: "Question 1" });
  await one.getByLabel("Question text").fill("Particles move from crowded to sparse.");
  await one.getByLabel("True is right").check();
  const two = teacher.getByRole("group", { name: "Question 2" });
  await two.getByLabel("Question text").fill("What drives diffusion?");
  await two.getByLabel("Format").selectOption({ label: "Pick one choice" });
  await two.getByLabel("Choice A", { exact: true }).fill("A concentration gradient");
  await two.getByLabel("Choice B", { exact: true }).fill("Sunlight");
  await two.getByLabel("Right choice A").check();
  await teacher.getByLabel("Correct feedback", { exact: true }).fill("Well pointed.");
  await teacher.getByLabel("Incorrect feedback").fill("Look again.");
}

test("Add a visualization-based exercise (Teacher)", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  await writeVisualizationExercise(teacher, "Biophysics", "Transport", "Point at the crossing");
  // only the chosen type's settings are shown
  await expect(teacher.getByRole("heading", { name: "Visualization-based settings" })).toBeVisible();
  await expect(teacher.getByLabel("Option A", { exact: true })).toBeHidden();
  // a save without the marked area is refused, and what was typed is kept
  await teacher.getByRole("button", { name: "Clear area" }).click();
  await teacher.getByRole("button", { name: "Save draft" }).click();
  await expect(teacher.locator(".alert.error")).toContainText("Mark the correct area on the visualization");
  await expect(teacher.getByLabel("Exercise title")).toHaveValue("Point at the crossing");
  await expect(teacher.getByRole("group", { name: "Question 1" }).getByLabel("Question text")).toHaveValue("Particles move from crowded to sparse.");
  await markArea(teacher);
  await teacher.getByRole("button", { name: "Publish exercise" }).click();
  await expect(teacher.getByRole("heading", { name: "Edit exercise: Point at the crossing" })).toBeVisible();
  await expect(teacher.getByText("Published", { exact: true }).first()).toBeVisible();
  // saved: the area, the Visualization and the questions come back
  await expect(teacher.getByText("Area marked", { exact: true })).toBeVisible();
  await expect(teacher.getByRole("combobox", { name: "Visualization" })).toContainText("Particles crossing a membrane");
  await expect(teacher.getByRole("group", { name: "Question 1" }).getByLabel("True is right")).toBeChecked();
  await expect(teacher.getByRole("group", { name: "Question 2" }).getByLabel("Right choice A")).toBeChecked();
});

test("Complete an interactive exercise: click a spot and answer the questions beside (Student)", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  await writeVisualizationExercise(teacher, "Cell physics", "Diffusion lab", "Point at the crossing");
  await teacher.getByRole("button", { name: "Publish exercise" }).click();
  await expect(teacher.getByText("Published", { exact: true }).first()).toBeVisible();

  const student = await as(browser, "Student");
  // 1. Open a subject (page SubjectDetail)
  await student.getByRole("link", { name: "Open subject: Cell physics" }).click();
  await student.locator("details", { hasText: "Diffusion lab" }).locator("summary").click();
  const row = student.getByRole("listitem").filter({ hasText: "Point at the crossing" });
  await expect(row).toContainText("Visualization-based");
  // 2. Open an exercise (page Exercise)
  await row.getByRole("link", { name: /Point at the crossing/ }).click();
  await expect(student.getByRole("heading", { name: "Exercise: Point at the crossing", level: 1 })).toBeVisible();
  await expect(student.getByRole("heading", { name: "Click where the particles cross the membrane." })).toBeVisible();
  // the page's own data carries no right area and no right answers
  const html = await student.content();
  expect(html).not.toMatch(/areaX|"area"|truth|"correct"/);
  // 3. Run the exercise: an empty Attempt is asked to be completed
  await student.getByRole("button", { name: "Check answer" }).click();
  await expect(student.getByText("Click a spot and answer every question first.")).toBeVisible();
  // a click outside the marked area, one question right, one wrong: one part of three
  const surface = student.getByRole("group", { name: "Visualization: click a spot" });
  await surface.scrollIntoViewIfNeeded();
  const box = (await surface.boundingBox())!;
  await student.mouse.click(box.x + box.width * 0.9, box.y + box.height * 0.9);
  await expect(student.getByText("Spot chosen")).toBeVisible();
  await student.getByRole("group", { name: /^Question 1/ }).getByLabel("True", { exact: true }).check();
  await student.getByRole("group", { name: /^Question 2/ }).getByLabel("Sunlight").check();
  await student.getByRole("button", { name: "Check answer" }).click();
  const result = student.getByRole("region", { name: "Your result" });
  await expect(result).toContainText("Score: 33%");
  await expect(result).toContainText("Click where the particles cross the membrane.✗ Incorrect");
  await expect(result).toContainText("Particles move from crowded to sparse.✓ Correct");
  await expect(result).toContainText("What drives diffusion?✗ Incorrect");
  await expect(result).toContainText("The correct answers are not shown");
  // retry: a click inside the area and every question right
  await surface.scrollIntoViewIfNeeded();
  const again = (await surface.boundingBox())!;
  await student.mouse.click(again.x + again.width * 0.3, again.y + again.height * 0.3);
  await student.getByRole("group", { name: /^Question 1/ }).getByLabel("True", { exact: true }).check();
  await student.getByRole("group", { name: /^Question 2/ }).getByLabel("A concentration gradient").check();
  await student.getByRole("button", { name: "Try again" }).click();
  await expect(result).toContainText("Score: 100%");
  await expect(result).toContainText("Well pointed.");
  // 4. See progress (page Progress)
  await student.getByRole("link", { name: "See progress" }).click();
  await expect(student.getByRole("heading", { name: "Your progress", level: 1 })).toBeVisible();
  const subject = student.getByRole("region", { name: "Cell physics" });
  await expect(subject.getByRole("group", { name: "Module 1: Diffusion lab" })).toContainText("Exercise: Point at the crossing100%");
  // phone width: the page still shows the picture and the questions
  await student.goBack();
  await student.setViewportSize({ width: 390, height: 800 });
  await expect(student.getByRole("group", { name: "Visualization: click a spot" })).toBeVisible();
});

// ExerciseEditor and Exercise as sketched, at desktop and phone width: the app bar's search field
// between the logo and the language picker, and every menu entry in sight.
const EDITOR = `/__check/sign-in?role=Teacher&next=${encodeURIComponent("/teacher/catalog/[id]/exercises/[exerciseId]")}`;

async function openSeededExercise(student: Page) {
  await student.goto("/__check/sign-in?role=Student&next=/catalog");
  await student.getByRole("link", { name: "Open subject: Cell Biology" }).click();
  await student.getByText("Module 2: Membranes").click();
  await student.getByRole("link", { name: "Find the channel" }).click();
  await expect(student.getByRole("group", { name: "Visualization: click a spot" })).toBeVisible();
}

/** The search field sits in the app bar after the logo and before the language picker, inside the screen. */
async function expectSearchInAppBar(page: Page, name: string, width: number) {
  const bar = page.getByRole("banner");
  const field = bar.getByRole("searchbox", { name });
  await expect(field).toBeVisible();
  await expect(field).toHaveAttribute("placeholder", name);
  const box = (await field.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width);
  expect(box.width).toBeGreaterThanOrEqual(160);
  const order = await bar.evaluate((el) => {
    const at = (sel: string) => [...el.querySelectorAll("*")].indexOf(el.querySelector(sel)!);
    return [at(".brand"), at("input[type=search]"), at(".lang-picker")];
  });
  expect(order[0]).toBeLessThan(order[1]);
  expect(order[1]).toBeLessThan(order[2]);
}

test("ExerciseEditor has 'Search modules' in the app bar, and it finds a Module's Subject", async ({ page }) => {
  await page.goto(EDITOR);
  await expect(page.getByRole("heading", { level: 1, name: "Edit exercise: Find the channel" })).toBeVisible();
  await expectSearchInAppBar(page, "Search modules", 1280);
  await page.setViewportSize({ width: 390, height: 800 });
  await expectSearchInAppBar(page, "Search modules", 390);
  await page.setViewportSize({ width: 1280, height: 720 });
  // "DNA" is a Module of Genetics: the search leads to CatalogEditor with that Subject, without Cell Biology
  await page.getByRole("searchbox", { name: "Search modules" }).fill("dna");
  await page.getByRole("searchbox", { name: "Search modules" }).press("Enter");
  const subjects = page.getByRole("list", { name: "All subjects" });
  await expect(subjects.getByRole("link", { name: "Genetics" })).toBeVisible();
  await expect(subjects.getByRole("link", { name: "Cell Biology" })).toHaveCount(0);
  await expect(page.getByRole("searchbox", { name: "Search modules" })).toHaveValue("dna");
  // emptied, it lists every Subject again
  await page.getByRole("searchbox", { name: "Search modules" }).fill("");
  await page.getByRole("searchbox", { name: "Search modules" }).press("Enter");
  await expect(subjects.getByRole("link", { name: "Cell Biology" })).toBeVisible();
  await expect(subjects.getByRole("link", { name: "Genetics" })).toBeVisible();
});

test("Exercise has 'Search subjects' in the app bar, and it finds a published Subject", async ({ page }) => {
  await openSeededExercise(page);
  await expectSearchInAppBar(page, "Search subjects", 1280);
  await page.setViewportSize({ width: 390, height: 800 });
  await expectSearchInAppBar(page, "Search subjects", 390);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole("searchbox", { name: "Search subjects" }).fill("cell");
  await page.getByRole("searchbox", { name: "Search subjects" }).press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Subjects" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open subject: Cell Biology" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open subject: Genetics" })).toHaveCount(0);
  await expect(page.getByRole("searchbox", { name: "Search subjects" })).toHaveValue("cell");
  // a Draft is never found by a Student
  await page.getByRole("searchbox", { name: "Search subjects" }).fill("hidden draft");
  await page.getByRole("searchbox", { name: "Search subjects" }).press("Enter");
  await expect(page.getByText("No subjects match your search.")).toBeVisible();
  await expect(page.getByRole("link", { name: /^Open subject/ })).toHaveCount(0);
});

/** At phone width every menu entry, Sign out included, is on the screen: none is cut off at the edge. */
async function expectWholeMenuInSight(page: Page, entries: string[]) {
  await page.setViewportSize({ width: 390, height: 800 });
  const menu = page.getByRole("navigation", { name: "Menu" });
  for (const name of entries) {
    const entry = name === "Sign out" ? menu.getByRole("button", { name }) : menu.getByRole("link", { name, exact: true });
    await expect(entry).toBeVisible();
    const box = (await entry.boundingBox())!;
    expect(box.x, name).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, name).toBeLessThanOrEqual(390);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
}

test("ExerciseEditor at phone width shows the whole menu", async ({ page }) => {
  await page.goto(EDITOR);
  await expectWholeMenuInSight(page, ["Catalog", "Media", "Question queue", "Class setup", "Invite students", "Class roster", "Class progress", "Flagged answers", "Passkeys", "Sign out"]);
});

test("Exercise at phone width shows the whole menu", async ({ page }) => {
  await openSeededExercise(page);
  await expectWholeMenuInSight(page, ["Catalog", "Progress", "My questions", "My account", "Sign out"]);
});
