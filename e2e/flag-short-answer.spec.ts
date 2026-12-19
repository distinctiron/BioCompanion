import { test, expect, type Browser } from "@playwright/test";

async function as(browser: Browser, role: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/__check/sign-in?role=${role}`);
  return page;
}

test("Flag an AI-marked short answer (Student)", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  await teacher.goto("/teacher/catalog");
  await teacher.getByLabel("Subject title").fill("Roots");
  await teacher.getByRole("button", { name: "Create subject" }).click();
  await teacher.getByLabel("Module name").fill("Water");
  await teacher.getByRole("button", { name: "Add module" }).click();
  await teacher.getByRole("button", { name: "Publish", exact: true }).click();
  await teacher.getByRole("region", { name: "Module 1: Water" }).getByRole("link", { name: "Add exercise" }).click();
  await teacher.getByRole("combobox", { name: /^Type/ }).selectOption({ label: "Short answer" });
  await teacher.getByLabel("Exercise title").fill("Root uptake");
  await teacher.getByLabel("Prompt").fill("How do roots take up water?");
  await teacher.getByRole("button", { name: "Publish exercise" }).click();
  await teacher.getByLabel("Model answer", { exact: true }).fill("Osmosis through root hairs");
  await teacher.getByLabel("Correct feedback", { exact: true }).fill("Well done");
  await teacher.getByLabel("Incorrect feedback").fill("Look again");
  await teacher.getByRole("button", { name: "Publish exercise" }).click();

  const student = await as(browser, "Student");
  await student.getByRole("link", { name: "Open subject: Roots" }).click();
  const mod = student.locator("details", { hasText: "Water" });
  await mod.locator("summary").click();
  await mod.getByRole("link", { name: /Root uptake/ }).click();
  // 1. See the short answer marked by AI
  await student.getByLabel("Your answer").fill("Nothing at all");
  await student.getByRole("button", { name: "Check answer" }).click();
  const result = student.getByRole("region", { name: "Your result" });
  await expect(result).toContainText("Marked by AI");
  // 2. Flag the mark as wrong, with a note
  await student.getByLabel("Note for the teacher (optional)").fill("I meant osmosis");
  await student.getByRole("button", { name: "Flag this mark as wrong" }).click();
  // Step 4, "See the teacher's decision on the flagged mark" ('Mark kept' / 'Mark changed by teacher'),
  // is deferred: the Teacher's decision UI is ticket 18, so it cannot be driven through the pages yet.
  // 3. Waiting for the teacher's review; it cannot be flagged twice
  await expect(result).toContainText("Waiting for the teacher's review");
  await expect(student.getByRole("button", { name: "Flag this mark as wrong" })).toHaveCount(0);
  // Progress lists the Flag as waiting
  await student.getByRole("link", { name: "See progress" }).first().click();
  const flags = student.getByRole("region", { name: "Flagged short answers" });
  await expect(flags.getByRole("listitem").filter({ hasText: "Root uptake" })).toContainText("Waiting");
  // opening it leads back to the exercise
  await flags.getByRole("link", { name: /Root uptake/ }).click();
  await expect(result).toContainText("Waiting for the teacher's review");
  // Trying again withdraws the open Flag: the new Attempt can be flagged afresh
  await student.getByLabel("Your answer").fill("Still nothing");
  await student.getByRole("button", { name: "Try again" }).click();
  await expect(result).not.toContainText("Waiting for the teacher's review");
  await expect(student.getByRole("button", { name: "Flag this mark as wrong" })).toBeVisible();
  await student.goto("/progress");
  await expect(student.getByRole("region", { name: "Flagged short answers" })).not.toContainText("Root uptake");
  // A right answer matching the Model answer exactly is not AI-marked and cannot be flagged
  await student.goBack();
  await student.getByLabel("Your answer").fill("osmosis through root hairs");
  await student.getByRole("button", { name: "Try again" }).click();
  await expect(student.getByRole("button", { name: "Flag this mark as wrong" })).toHaveCount(0);
});
