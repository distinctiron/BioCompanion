import { test, expect, type Browser, type Page } from "@playwright/test";

async function as(browser: Browser, role: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/__check/sign-in?role=${role}`);
  return page;
}

/** Drags on the marking surface from one point to another, given as fractions of it. */
async function drag(page: Page, from: [number, number], to: [number, number]) {
  // scrolled to the middle of the window, so the whole surface is in sight
  await page.getByRole("group", { name: "Marking surface" }).evaluate((el) => el.scrollIntoView({ block: "center" }));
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
  // a true-or-false question shows no choices
  await expect(one.getByLabel("Choice A", { exact: true })).toBeHidden();
  const two = teacher.getByRole("group", { name: "Question 2" });
  await two.getByLabel("Question text").fill("What drives diffusion?");
  await two.getByLabel("Format").selectOption({ label: "Pick one choice" });
  // a pick-one question shows no True/False answer
  await expect(two.getByLabel("True is right")).toBeHidden();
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
  // a picture does not turn: no rotate setting, no turning hint, and it is marked on straight away
  await expect(teacher.getByLabel("Students can rotate the model")).toHaveCount(0);
  await expect(teacher.getByText("Drag to turn the model")).toHaveCount(0);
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

/** The smallest GLB: header and an empty glTF JSON chunk. */
function glb() {
  const json = Buffer.from('{"asset":{"version":"2.0"}}   '.slice(0, 28));
  const out = Buffer.alloc(12 + 8 + json.length);
  out.write("glTF", 0);
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(json.length, 12);
  out.write("JSON", 16);
  json.copy(out, 20);
  return out;
}

test("A 3D model turns until the Teacher marks on it, and turns for Students only when the Teacher allows it", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  // the model, uploaded on MediaUpload
  await teacher.goto("/teacher/media");
  await teacher.getByLabel("Title").fill("Cell model");
  await teacher.locator('input[type="file"]').setInputFiles({ name: "cell.glb", mimeType: "model/gltf-binary", buffer: glb() });
  await teacher.getByRole("button", { name: "Upload", exact: true }).click();
  await expect(teacher.getByRole("status")).toContainText("Uploaded");
  // ExerciseEditor: a visualization-based Exercise on it
  await teacher.goto("/teacher/catalog");
  await teacher.getByLabel("Subject title").fill("Cell shapes");
  await teacher.getByRole("button", { name: "Create subject" }).click();
  await teacher.getByLabel("Module name").fill("Organelles in 3D");
  await teacher.getByRole("button", { name: "Add module" }).click();
  await teacher.getByRole("button", { name: "Publish", exact: true }).click();
  await teacher.getByRole("group", { name: "Exercises: Organelles in 3D" }).getByRole("link", { name: "Add exercise" }).click();
  await teacher.getByRole("combobox", { name: /^Type/ }).selectOption({ label: "Visualization-based" });
  await teacher.getByLabel("Exercise title").fill("Find it in 3D");
  await teacher.getByLabel("Prompt").fill("Click the mitochondrion.");
  await teacher.getByRole("combobox", { name: "Visualization" }).selectOption({ label: "Cell model" });
  await expect(teacher.getByLabel("Students can rotate the model")).toBeChecked();
  // the model is free to turn: nothing lies over it until the Teacher chooses to mark
  await expect(teacher.getByText("Drag to turn the model; scroll or pinch to zoom.")).toBeVisible();
  await expect(teacher.getByRole("group", { name: "Marking surface" })).toHaveCount(0);
  await teacher.getByRole("button", { name: "Mark correct area" }).click();
  await expect(teacher.getByText("While you mark or point, the model stays in its starting view.")).toBeVisible();
  await markArea(teacher);
  // going back to turning hides the surface again; the area stays marked
  await teacher.getByRole("button", { name: "Mark correct area" }).click();
  await expect(teacher.getByRole("group", { name: "Marking surface" })).toHaveCount(0);
  await expect(teacher.getByText("Area marked", { exact: true })).toBeVisible();
  const one = teacher.getByRole("group", { name: "Question 1" });
  await one.getByLabel("Question text").fill("Mitochondria make ATP.");
  await one.getByLabel("True is right").check();
  await teacher.getByRole("button", { name: "Publish exercise" }).click();
  await expect(teacher.getByRole("heading", { name: "Edit exercise: Find it in 3D" })).toBeVisible();
  await expect(teacher.getByLabel("Students can rotate the model")).toBeChecked();
  await expect(teacher.getByText("Area marked", { exact: true })).toBeVisible();
  const editor = teacher.url();

  // Exercise: the Student turns the model, then points
  const student = await as(browser, "Student");
  await student.getByRole("link", { name: "Open subject: Cell shapes" }).click();
  await student.locator("details", { hasText: "Organelles in 3D" }).locator("summary").click();
  await student.getByRole("listitem").filter({ hasText: "Find it in 3D" }).getByRole("link", { name: /Find it in 3D/ }).click();
  await expect(student.getByText("Drag to turn the model; scroll or pinch to zoom.")).toBeVisible();
  await expect(student.getByRole("group", { name: "Visualization: click a spot" })).toHaveCount(0);
  await student.getByRole("button", { name: "Point at a spot" }).click();
  const surface = student.getByRole("group", { name: "Visualization: click a spot" });
  await surface.scrollIntoViewIfNeeded();
  const box = (await surface.boundingBox())!;
  await student.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.3);
  await expect(student.getByText("Spot chosen")).toBeVisible();
  await student.getByRole("group", { name: /^Question 1/ }).getByLabel("True", { exact: true }).check();
  await student.getByRole("button", { name: "Check answer" }).click();
  await expect(student.getByRole("region", { name: "Your result" })).toContainText("Score: 100%");

  // the Teacher turns rotating off: the Student points straight at the model, which does not turn
  await teacher.goto(editor);
  await teacher.getByLabel("Students can rotate the model").uncheck();
  await teacher.getByRole("button", { name: "Publish exercise", exact: true }).click();
  await expect(teacher.getByLabel("Students can rotate the model")).not.toBeChecked();
  await student.reload();
  await expect(student.getByRole("group", { name: "Visualization: click a spot" })).toBeVisible();
  await expect(student.getByRole("button", { name: "Point at a spot" })).toHaveCount(0);
  await expect(student.getByText("Drag to turn the model; scroll or pinch to zoom.")).toHaveCount(0);
});
