import { test, expect, type Browser } from "@playwright/test";

async function as(browser: Browser, role: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/__check/sign-in?role=${role}`);
  return page;
}

test("Complete an interactive exercise: a short answer marked by AI (Student)", async ({ browser }) => {
  // The Teacher writes it with one Model answer, and publishes it (page ExerciseEditor).
  const teacher = await as(browser, "Teacher");
  await teacher.goto("/teacher/catalog");
  await teacher.getByLabel("Subject title").fill("Plants");
  await teacher.getByRole("button", { name: "Create subject" }).click();
  await teacher.getByLabel("Module name").fill("Leaves");
  await teacher.getByRole("button", { name: "Add module" }).click();
  await teacher.getByRole("button", { name: "Publish", exact: true }).click();
  await teacher.getByRole("region", { name: "Module 1: Leaves" }).getByRole("link", { name: "Add exercise" }).click();
  await teacher.getByRole("combobox", { name: /^Type/ }).selectOption({ label: "Short answer" });
  await teacher.getByLabel("Exercise title").fill("What do leaves do");
  await teacher.getByLabel("Prompt").fill("What happens in a leaf?");
  await teacher.getByRole("button", { name: "Publish exercise" }).click();
  await expect(teacher.getByText("Write the Model answer for a short answer")).toBeVisible();
  await teacher.getByLabel("Model answer", { exact: true }).fill("Photosynthesis makes sugar");
  await teacher.getByLabel("Correct feedback", { exact: true }).fill("Well done");
  await teacher.getByLabel("Incorrect feedback").fill("Look again");
  await teacher.getByRole("button", { name: "Publish exercise" }).click();

  const student = await as(browser, "Student");
  // 1. Open a subject (page SubjectDetail)
  await student.getByRole("link", { name: "Open subject: Plants" }).click();
  const mod = student.locator("details", { hasText: "Leaves" });
  await mod.locator("summary").click();
  await expect(mod.getByRole("listitem").filter({ hasText: "What do leaves do" })).toContainText("Short answer");
  // 2. Open the exercise (page Exercise)
  await mod.getByRole("link", { name: /What do leaves do/ }).click();
  await expect(student.getByRole("heading", { name: "Exercise: What do leaves do", level: 1 })).toBeVisible();
  // the page's text never holds the Model answer
  expect(await student.content()).not.toContain("Photosynthesis makes sugar");
  // 3. Run it: nothing typed
  await student.getByRole("button", { name: "Check answer" }).click();
  // a blocked answer is not submitted: asked to rephrase, the text stays in the field
  await student.getByLabel("Your answer").fill("Ring me on 12 34 56 78 90");
  await student.getByRole("button", { name: "Check answer" }).click();
  await expect(student.getByRole("alert").filter({ hasText: "rephrase" })).toContainText("Please rephrase it without personal details");
  await expect(student.getByLabel("Your answer")).toHaveValue("Ring me on 12 34 56 78 90");
  await expect(student.getByRole("region", { name: "Your result" })).toHaveCount(0);
  // an answer sharing some of the meaning is marked partly right by the AI, and shown as AI-marked
  await student.getByLabel("Your answer").fill("Photosynthesis happens");
  await student.getByRole("button", { name: "Check answer" }).click();
  const result = student.getByRole("region", { name: "Your result" });
  await expect(result).toContainText("Marked by AI");
  await expect(result).toContainText("Score: 50%");
  await expect(result).toContainText("Partly right");
  // an answer equal to the Model answer ignoring capitals and spaces is right, not AI-marked
  await student.getByLabel("Your answer").fill("  PHOTOSYNTHESIS  makes   SUGAR ");
  await student.getByRole("button", { name: "Try again" }).click();
  await expect(result).toContainText("Score: 100%");
  await expect(result).not.toContainText("Marked by AI");
  await student.getByLabel("Your answer").fill("Nothing at all");
  await student.getByRole("button", { name: "Try again" }).click();
  await expect(result).toContainText("Score: 0%");
  await expect(result).toContainText("Marked by AI");
  expect(await student.content()).not.toContain("Photosynthesis makes sugar");
  // 4. See progress (page Progress)
  await student.getByRole("link", { name: "See progress" }).click();
  await expect(student.getByRole("heading", { name: "Your progress", level: 1 })).toBeVisible();
  const row = student.getByRole("group", { name: "Module 1: Leaves" }).getByRole("listitem").filter({ hasText: "What do leaves do" });
  await expect(row).toContainText("Marked by AI");
  await expect(row).toContainText("0%");
});

test("The Teacher's editor shows only the settings of the chosen type (ExerciseEditor)", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  await teacher.goto("/teacher/catalog");
  await teacher.getByLabel("Subject title").fill("Fungi");
  await teacher.getByRole("button", { name: "Create subject" }).click();
  await teacher.getByLabel("Module name").fill("Moulds");
  await teacher.getByRole("button", { name: "Add module" }).click();
  await teacher.getByRole("region", { name: "Module 1: Moulds" }).getByRole("link", { name: "Add exercise" }).click();
  await expect(teacher.getByLabel("Option A")).toBeVisible();
  await expect(teacher.getByLabel("Model answer", { exact: true })).toBeHidden();
  await teacher.getByRole("combobox", { name: /^Type/ }).selectOption({ label: "Short answer" });
  await expect(teacher.getByLabel("Model answer", { exact: true })).toBeVisible();
  await expect(teacher.getByLabel("Option A")).toBeHidden();
});
