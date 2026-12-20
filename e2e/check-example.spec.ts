import { test, expect, type Browser, type Page } from "@playwright/test";

// In check mode a page opens with its route's placeholders left in the address: they stand for
// the seeded Subject (Cell Biology) and its seeded Lesson, Visualization and visualization-based Exercise.
const open = (page: Page, role: "Student" | "Teacher", path: string) => page.goto(`/__check/sign-in?role=${role}&next=${encodeURIComponent(path)}`);
const crumb = (page: Page, name: string) => page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name });

test("ExerciseEditor opens on the placeholder address with the seeded Exercise", async ({ page }) => {
  await open(page, "Teacher", "/teacher/catalog/[id]/exercises/[exerciseId]");
  await expect(page.getByRole("heading", { level: 1, name: "Edit exercise: Find the channel" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Marking surface" })).toBeVisible();
  await expect(crumb(page, "Cell Biology")).toBeVisible();
});

test("ExerciseEditor for a new Exercise opens on the placeholder address", async ({ page }) => {
  await open(page, "Teacher", "/teacher/catalog/[id]/exercises/new");
  await expect(page.getByRole("heading", { level: 1, name: "Write exercise" })).toBeVisible();
  await expect(crumb(page, "Cell Biology")).toBeVisible();
});

test("Exercise opens on the placeholder address with the seeded visualization-based Exercise and its question beside", async ({ page }) => {
  await open(page, "Student", "/catalog/[id]/exercises/[exerciseId]");
  await expect(page.getByRole("heading", { level: 1, name: "Exercise: Find the channel" })).toBeVisible();
  await expect(crumb(page, "Cell Biology")).toBeVisible();
  await expect(page.getByRole("group", { name: "Visualization: click a spot" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Question 1: Particles move from the crowded side to the sparse side." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Check answer" })).toBeVisible();
});

// The factory opens the Exercise page by itself, at /exercises/[id]: in check mode that is the seeded Simulation Exercise.
for (const address of ["/exercises/[id]", "/exercises/%5Bid%5D", "/exercises/<id>"]) {
  test(`Exercise opens on ${address} with the seeded Simulation Exercise, signed in by role`, async ({ page }) => {
    const response = await open(page, "Student", address);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: "Exercise: Trace the transport path" })).toBeVisible();
    await expect(crumb(page, "Cell Biology")).toBeVisible();
    await expect(page.getByRole("group", { name: "Settings you can change" })).toBeVisible();
    await expect(page.getByRole("group", { name: /^Question 1:/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Check answer" })).toBeVisible();
  });
}

test("Exercise at /exercises/[id] works as the real page does: the Simulation runs and follows its setting", async ({ page }) => {
  await open(page, "Student", "/exercises/[id]");
  await expect(page.locator("iframe[title='Simulation']")).toHaveAttribute("sandbox", "allow-scripts");
  const result = page.getByTestId("simulation-result");
  await expect(result).toContainText("Particles: 60");
  await page.getByRole("slider").fill("100");
  await expect(result).toContainText("Particles: 100");
});

test("only a placeholder stands for the example: /exercises/<a real id> is still not a page", async ({ page }) => {
  const response = await open(page, "Student", "/exercises/00000000-0000-4000-8000-000000001007");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This page does not exist." })).toBeVisible();
});

test("SubjectDetail opens on the placeholder address with the seeded Subject", async ({ page }) => {
  await open(page, "Student", "/catalog/[id]");
  await expect(page.getByRole("heading", { level: 1, name: "Cell Biology" })).toBeVisible();
  await page.getByText("Module 2: Membranes").click();
  // its links lead to the real addresses
  await page.getByRole("link", { name: "Find the channel" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Exercise: Find the channel" })).toBeVisible();
  await expect(page).toHaveURL(/\/catalog\/[0-9a-f-]{36}\/exercises\/[0-9a-f-]{36}$/);
});

/**
 * A Student of their own, joined with the Class's Invite link. Opening a Lesson counts it as opened,
 * and the seeded Student's progress is what other flows start from, so it is left alone.
 */
async function newStudent(browser: Browser): Promise<Page> {
  const teacher = await (await browser.newContext()).newPage();
  await teacher.goto("/__check/sign-in?role=Teacher&next=/teacher/class/invite");
  const link = await teacher.getByRole("textbox", { name: "Link", exact: true }).inputValue();
  const student = await (await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": "203.0.113.212" } })).newPage();
  await student.goto(link);
  await student.getByRole("link", { name: "Continue" }).click();
  await student.getByLabel("First name").fill("Noor");
  await student.getByLabel("Last name").fill("Holm");
  await student.getByLabel("School email").fill(`noor${Date.now()}@school.example`);
  await student.getByLabel("Password", { exact: true }).fill("photosynthesis-42");
  await student.getByLabel("Confirm password").fill("photosynthesis-42");
  await student.getByLabel("I agree to the class rules and privacy notice").check();
  await student.getByRole("button", { name: "Create account and join class" }).click();
  await expect(student).toHaveURL(/\/catalog$/);
  return student;
}

test("Lesson opens on the placeholder address with the seeded Lesson and its Visualization", async ({ browser }) => {
  const page = await newStudent(browser);
  await page.goto("/catalog/[id]/lessons/[lessonId]");
  await expect(page.getByRole("heading", { level: 1, name: "Diffusion" })).toBeVisible();
  await expect(crumb(page, "Cell Biology")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "What is diffusion?" })).toBeVisible();
  await expect(page.getByRole("img", { name: /Particles crossing a membrane/ })).toBeVisible();
});

test("Visualization opens on the placeholder address with the seeded picture", async ({ page }) => {
  await open(page, "Student", "/catalog/[id]/visualizations/[vizId]");
  await expect(page.getByRole("heading", { level: 1, name: "Particles crossing a membrane" })).toBeVisible();
  await expect(crumb(page, "Cell Biology")).toBeVisible();
  await expect(page.getByRole("img", { name: /Particles crossing a membrane/ })).toBeVisible();
});

test("CatalogEditor for a Subject opens on the placeholder address with the seeded Subject", async ({ page }) => {
  await open(page, "Teacher", "/teacher/catalog/[id]");
  await expect(page.getByRole("heading", { level: 1, name: "Edit subject: Cell Biology" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Modules" })).toContainText("Membranes");
  await expect(page.getByRole("group", { name: "Exercises: Membranes" }).getByRole("link", { name: "Find the channel", exact: true })).toBeVisible();
});

test("a placeholder address still asks who is there: a Student does not get the Teacher's page", async ({ page }) => {
  await open(page, "Student", "/teacher/catalog/[id]");
  await expect(page.getByRole("heading", { name: "This page does not exist." })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: /Edit subject/ })).toHaveCount(0);
});
