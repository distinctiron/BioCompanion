import { test, expect, type Browser } from "@playwright/test";

async function as(browser: Browser, role: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/__check/sign-in?role=${role}`);
  return page;
}

test("Add an interactive exercise: a Simulation built with the Simulation assistant, saved to the Exercise, run by a Student (Teacher)", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  // 1. Open the catalog editor (CatalogEditor): a Subject with a Module
  await teacher.goto("/teacher/catalog");
  await teacher.getByLabel("Subject title").fill("Plant cells");
  await teacher.getByRole("button", { name: "Create subject" }).click();
  await teacher.getByLabel("Module name").fill("Water movement");
  await teacher.getByRole("button", { name: "Add module" }).click();
  await teacher.getByRole("button", { name: "Publish", exact: true }).click();
  await teacher.getByRole("group", { name: "Exercises: Water movement" }).getByRole("link", { name: "Add exercise" }).click();

  // 2. Choose an exercise type and write it (ExerciseEditor)
  await teacher.getByRole("combobox", { name: /^Type/ }).selectOption({ label: "Simulation" });
  await teacher.getByLabel("Exercise title").fill("Osmosis in a plant cell");
  await teacher.getByLabel("Prompt").fill("Run the simulation, change the settings and answer.");
  // 3. Tie it to a module or lesson: it is tied to the Module chosen when it was added
  await expect(teacher.getByRole("combobox", { name: /^Module/ })).toContainText("Water movement");
  // 4. Configure the chosen type's settings: only the Simulation's are shown
  await expect(teacher.getByRole("heading", { name: "Simulation settings" })).toBeVisible();
  await expect(teacher.getByLabel("Option A", { exact: true })).toBeHidden();
  await expect(teacher.getByRole("combobox", { name: "Visualization" })).toBeHidden();
  // a Simulation Exercise needs a question beside it; a refused save keeps what was typed
  await teacher.getByRole("button", { name: "Open simulation builder" }).click();
  await expect(teacher.locator(".alert.error")).toBeVisible();
  await expect(teacher.getByLabel("Exercise title")).toHaveValue("Osmosis in a plant cell");
  // 6. Pair the exercise with questions (they sit beside the simulation and score it)
  const one = teacher.getByRole("group", { name: "Question 1" });
  await one.getByLabel("Question text").fill("Water moves towards the more concentrated solution.");
  await one.getByLabel("True is right").check();

  // 5. Build a simulation (SimulationBuilder)
  await teacher.getByRole("button", { name: "Open simulation builder" }).click();
  await expect(teacher.getByRole("heading", { name: "Simulation builder", level: 1 })).toBeVisible();
  // the Teacher describes it in plain words: there is no code box
  await expect(teacher.getByText("Answers come from an AI and can be wrong.")).toBeVisible();
  await expect(teacher.getByRole("textbox")).toHaveCount(1);
  // the sketch's other parts: crumb, controls, version history, the note about questions
  await expect(teacher.getByRole("navigation", { name: /bread/i }).getByText("Simulation", { exact: true })).toBeVisible();
  await expect(teacher.getByText("Questions are written in the exercise editor")).toBeVisible();
  const request = teacher.getByLabel("Describe the simulation");
  await request.fill("Osmosis in a plant cell, with water and salt");
  await teacher.getByRole("button", { name: "Send", exact: true }).click();
  const chat = teacher.getByRole("log", { name: "Conversation" });
  await expect(chat).toContainText("Osmosis in a plant cell, with water and salt");
  await expect(chat).toContainText("I built a simulation for");
  await expect(chat).not.toContainText("```");
  await expect(teacher.getByRole("heading", { name: "Version history" })).toBeVisible();
  await expect(teacher.locator(".version")).toHaveCount(1);
  await expect(teacher.locator(".version")).toContainText("Current");
  // it runs in the same locked frame
  const frame = teacher.locator("iframe[title='Simulation']");
  await expect(frame).toHaveAttribute("sandbox", "allow-scripts");
  const result = teacher.getByTestId("simulation-result");
  await expect(result).toContainText("Asked: Osmosis in a plant cell, with water and salt");
  await expect(request).toHaveValue("");
  await expect(teacher.getByRole("button", { name: "Play" })).toBeVisible();
  await expect(teacher.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(teacher.getByRole("button", { name: "Reset" })).toBeVisible();
  await teacher.getByRole("button", { name: "Pause" }).click();
  await expect(teacher.getByRole("button", { name: "Play" })).toBeEnabled();
  await teacher.getByRole("button", { name: "Play" }).click();

  // a change is asked for in words; the running simulation follows it
  await request.fill("make it faster");
  await teacher.getByRole("button", { name: "Send", exact: true }).click();
  await expect(result).toContainText("Asked: make it faster");
  await expect(teacher.locator(".version")).toHaveCount(2);
  await teacher.locator(".version", { hasText: "Version 1" }).getByRole("button", { name: "Restore" }).click();
  await expect(result).toContainText("Asked: Osmosis in a plant cell");
  await teacher.locator(".version", { hasText: "Version 2" }).getByRole("button", { name: "Restore" }).click();
  await expect(result).toContainText("Asked: make it faster");

  // a request the Guard blocks leaves the chat and the simulation as they were, and the text is kept
  await request.fill("my name is Freja and my mail is freja@example.org");
  await teacher.getByRole("button", { name: "Send", exact: true }).click();
  await expect(teacher.locator(".alert.warning")).toContainText("could not be sent");
  await expect(result).toContainText("Asked: make it faster");
  await expect(chat).not.toContainText("freja@example.org");
  await expect(request).toHaveValue("my name is Freja and my mail is freja@example.org");

  // when the assistant fails, a message is in the chat, the last working version stays, and the request is kept to resend
  await request.fill("make it fail");
  await teacher.getByRole("button", { name: "Send", exact: true }).click();
  await expect(chat).toContainText("could not answer just now");
  await expect(result).toContainText("Asked: make it faster");
  await expect(request).toHaveValue("make it fail");
  await request.fill("make it slower");
  await teacher.getByRole("button", { name: "Send", exact: true }).click();
  await expect(teacher.getByRole("button", { name: "Resend" })).toHaveCount(0);
  await expect(result).toContainText("Asked: make it slower");

  // the Teacher chooses which settings Students may adjust: only the number of particles
  await expect(teacher.getByRole("slider")).toHaveCount(2);
  await teacher.getByLabel("Students can change: Speed").uncheck();
  await expect(teacher.getByRole("slider")).toHaveCount(1);
  await teacher.getByRole("button", { name: "Save to the exercise" }).click();
  await expect(teacher.getByText("Saved to the exercise.")).toBeVisible();

  // back in the editor the exercise is saved, with its simulation; it is published
  await teacher.getByRole("link", { name: "Back to the exercise" }).click();
  await expect(teacher.getByRole("heading", { name: "Edit exercise: Osmosis in a plant cell" })).toBeVisible();
  await expect(teacher.getByText("Simulation saved. Settings Students can change: 1.")).toBeVisible();
  await expect(teacher.getByRole("group", { name: "Question 1" }).getByLabel("True is right")).toBeChecked();
  await teacher.getByRole("button", { name: "Publish exercise" }).click();
  await expect(teacher.getByText("Published", { exact: true }).first()).toBeVisible();

  // a Student can then run it, and change only the setting left adjustable
  const student = await as(browser, "Student");
  await student.getByRole("link", { name: "Open subject: Plant cells" }).click();
  await student.locator("details", { hasText: "Water movement" }).locator("summary").click();
  await student.getByRole("link", { name: /Osmosis in a plant cell/ }).click();
  await expect(student.getByTestId("simulation-result")).toContainText("Asked: make it slower");
  await expect(student.getByTestId("simulation-result")).toContainText("speed: 3");
  await expect(student.getByRole("slider")).toHaveCount(1);
  await student.getByRole("slider").fill("60");
  await expect(student.getByTestId("simulation-result")).toContainText("particles: 60");
  await expect(student.getByTestId("simulation-result")).toContainText("speed: 3");
});

test("A Student has no Simulation builder", async ({ browser }) => {
  const student = await as(browser, "Student");
  const res = await student.goto("/teacher/catalog/00000000-0000-4000-8000-000000000004/exercises/00000000-0000-4000-8000-000000001007/simulation");
  expect(res!.status()).not.toBe(200);
});

test("A Simulation Exercise that was never built cannot be published", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  await teacher.goto("/teacher/catalog");
  await teacher.getByLabel("Subject title").fill("Unbuilt");
  await teacher.getByRole("button", { name: "Create subject" }).click();
  await teacher.getByLabel("Module name").fill("Nothing");
  await teacher.getByRole("button", { name: "Add module" }).click();
  await teacher.getByRole("group", { name: "Exercises: Nothing" }).getByRole("link", { name: "Add exercise" }).click();
  await teacher.getByRole("combobox", { name: /^Type/ }).selectOption({ label: "Simulation" });
  await teacher.getByLabel("Exercise title").fill("Empty sim");
  await teacher.getByLabel("Prompt").fill("Run it.");
  const one = teacher.getByRole("group", { name: "Question 1" });
  await one.getByLabel("Question text").fill("Is it built?");
  await one.getByLabel("True is right").check();
  await teacher.getByRole("button", { name: "Publish exercise" }).click();
  await expect(teacher.locator(".alert.error")).toContainText("Build the simulation");
  await expect(teacher.getByLabel("Exercise title")).toHaveValue("Empty sim");
});

test("The Simulation builder works at phone width", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 700 } });
  const teacher = await context.newPage();
  await teacher.goto("/__check/sign-in?role=Teacher");
  await teacher.goto("/teacher/catalog");
  await teacher.getByLabel("Subject title").fill("Phone");
  await teacher.getByRole("button", { name: "Create subject" }).click();
  await teacher.getByLabel("Module name").fill("Small");
  await teacher.getByRole("button", { name: "Add module" }).click();
  await teacher.getByRole("group", { name: "Exercises: Small" }).getByRole("link", { name: "Add exercise" }).click();
  await teacher.getByRole("combobox", { name: /^Type/ }).selectOption({ label: "Simulation" });
  await teacher.getByLabel("Exercise title").fill("Phone sim");
  await teacher.getByLabel("Prompt").fill("Run it.");
  const one = teacher.getByRole("group", { name: "Question 1" });
  await one.getByLabel("Question text").fill("More particles on one side makes more water move across the membrane.");
  await one.getByLabel("True is right").check();
  const overflow = () => teacher.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(await overflow()).toBe(false);
  await teacher.getByRole("button", { name: "Open simulation builder" }).click();
  await expect(teacher.getByRole("heading", { name: "Simulation builder", level: 1 })).toBeVisible();
  await teacher.getByLabel("Describe the simulation").fill("Osmosis");
  await teacher.getByRole("button", { name: "Send", exact: true }).click();
  await expect(teacher.getByTestId("simulation-result")).toContainText("Asked: Osmosis");
  await expect(teacher.getByRole("button", { name: "Save to the exercise" })).toBeVisible();
  await expect(teacher.getByRole("button", { name: "Play" })).toBeVisible();
  expect(await overflow()).toBe(false);
  await teacher.getByRole("button", { name: "Save to the exercise" }).click();
  await expect(teacher.getByText("Saved to the exercise.")).toBeVisible();
});
