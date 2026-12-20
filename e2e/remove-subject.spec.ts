import { test, expect, type Browser, type Page } from "@playwright/test";

async function as(browser: Browser, role: "Teacher" | "Student"): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/__check/sign-in?role=${role}`);
  return page;
}

/** The Teacher makes a Published Subject with a Published Lesson, from CatalogEditor. */
async function publishedSubject(teacher: Page, title: string, lesson: string) {
  await teacher.goto("/teacher/catalog");
  await teacher.getByLabel("Subject title").fill(title);
  await teacher.getByRole("button", { name: "Create subject" }).click();
  await teacher.getByLabel("Module name").fill("Tides");
  await teacher.getByRole("button", { name: "Add module" }).click();
  const add = teacher.getByRole("form", { name: "Add lesson: Tides" });
  await add.getByLabel("Lesson title").fill(lesson);
  await add.getByRole("button", { name: "Add lesson" }).click();
  await teacher.getByRole("form", { name: `Lesson: ${lesson}` }).getByRole("button", { name: "Publish lesson" }).click();
  await teacher.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(teacher.locator(".page-head").first()).toContainText("Published");
}

/** The Student opens the Lesson, so it is Done. */
async function studentOpens(student: Page, subject: string, lesson: string) {
  await student.goto("/catalog");
  await student.getByRole("link", { name: `Open subject: ${subject}` }).click();
  await student.locator("details", { hasText: "Tides" }).locator("summary").click();
  await student.getByRole("link", { name: new RegExp(lesson) }).click();
  await expect(student.getByRole("heading", { name: lesson, level: 1 })).toBeVisible();
}

const auditLog = (page: Page) => page.getByRole("list", { name: "Audit log" });

test("Remove or unpublish a subject (Teacher): unpublish hides it and keeps progress; delete removes it; both audited", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  const student = await as(browser, "Student");
  await publishedSubject(teacher, "Marine Biology", "Rock pools");
  await studentOpens(student, "Marine Biology", "Rock pools");

  // 1. Find the subject (page CatalogEditor)
  await teacher.goto("/teacher/catalog");
  const row = teacher.getByRole("listitem").filter({ has: teacher.getByRole("link", { name: "Marine Biology" }) });
  await expect(row).toContainText("Published");
  await row.getByRole("link", { name: "Marine Biology" }).click();
  await expect(teacher.getByRole("heading", { name: "Edit subject: Marine Biology" })).toBeVisible();

  // 2. Unpublish it (page CatalogEditor)
  await teacher.getByRole("button", { name: "Unpublish subject" }).click();
  await expect(teacher.locator(".page-head").first()).toContainText("Draft");
  await expect(teacher.getByRole("button", { name: "Unpublish subject" })).toHaveCount(0);
  await student.goto("/catalog");
  await expect(student.getByRole("heading", { name: "Subjects" })).toBeVisible();
  await expect(student.getByText("Marine Biology")).toHaveCount(0);
  await teacher.goto("/teacher/catalog");
  await expect(auditLog(teacher).getByRole("listitem").first()).toContainText("Subject unpublished: Marine Biology");
  await expect(auditLog(teacher).getByRole("listitem").first()).toContainText(/\d{1,2}:\d{2}/);

  // republished, the Student's progress is still there
  await teacher.getByRole("link", { name: "Marine Biology" }).click();
  await teacher.getByRole("button", { name: "Publish", exact: true }).click();
  await student.goto("/catalog");
  await student.getByRole("link", { name: "Open subject: Marine Biology" }).click();
  await student.locator("details", { hasText: "Tides" }).locator("summary").click();
  await expect(student.getByRole("listitem").filter({ hasText: "Rock pools" })).toContainText("Done");

  // 2. Delete it (page CatalogEditor): asked first, Cancel changes nothing
  await teacher.getByRole("link", { name: "Delete subject" }).click();
  const confirm = teacher.getByRole("dialog", { name: "Delete \"Marine Biology\"?" });
  await expect(confirm).toContainText("1 module, 1 lesson and 0 exercises");
  await expect(confirm).toContainText("This cannot be undone");
  await confirm.getByRole("link", { name: "Cancel" }).click();
  await expect(teacher.getByRole("dialog")).toHaveCount(0);
  await expect(teacher.getByRole("heading", { name: "Edit subject: Marine Biology" })).toBeVisible();
  await teacher.getByRole("link", { name: "Delete subject" }).click();
  await teacher.getByRole("dialog").getByRole("button", { name: "Delete subject" }).click();

  await expect(teacher.getByRole("heading", { name: "Catalog", level: 1 })).toBeVisible();
  await expect(teacher.getByRole("status")).toContainText("Subject deleted");
  await expect(teacher.getByRole("list", { name: "All subjects" }).getByText("Marine Biology")).toHaveCount(0);
  await expect(auditLog(teacher).getByRole("listitem").first()).toContainText("Subject deleted: Marine Biology");
  await student.goto("/catalog");
  await expect(student.getByText("Marine Biology")).toHaveCount(0);
  await student.goto("/progress");
  await expect(student.getByText("Marine Biology")).toHaveCount(0);
});

test("a single Lesson is unpublished and deleted from CatalogEditor, each audited", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  const student = await as(browser, "Student");
  await publishedSubject(teacher, "Coral reefs", "Polyps");
  await teacher.getByRole("group", { name: "Publishing: Polyps" }).getByRole("button", { name: "Unpublish lesson" }).click();
  await expect(teacher.getByRole("form", { name: "Lesson: Polyps" })).toContainText("Draft");
  await student.goto("/catalog");
  await student.getByRole("link", { name: "Open subject: Coral reefs" }).click();
  await expect(student.getByRole("link", { name: /Polyps/ })).toHaveCount(0);

  await teacher.getByRole("group", { name: "Publishing: Polyps" }).getByRole("link", { name: "Delete lesson" }).click();
  await teacher.getByRole("dialog", { name: "Delete \"Polyps\"?" }).getByRole("button", { name: "Delete lesson" }).click();
  await expect(teacher.getByRole("form", { name: "Lesson: Polyps" })).toHaveCount(0);
  await teacher.goto("/teacher/catalog");
  await expect(auditLog(teacher).getByRole("listitem").nth(0)).toContainText("Lesson deleted: Polyps");
  await expect(auditLog(teacher).getByRole("listitem").nth(1)).toContainText("Lesson unpublished: Polyps");
});

test("a single Exercise is unpublished and deleted from its row on CatalogEditor, each audited", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  const student = await as(browser, "Student");
  await publishedSubject(teacher, "Estuaries", "Salt marsh");
  const editor = teacher.url();
  await teacher.getByRole("region", { name: "Module 1: Tides" }).getByRole("group", { name: "Exercises: Tides" }).getByRole("link", { name: "Add exercise" }).click();
  await teacher.getByLabel("Exercise title").fill("Brackish water");
  await teacher.getByLabel("Prompt").fill("Which is brackish?");
  await teacher.getByLabel("Option A", { exact: true }).fill("Estuary water");
  await teacher.getByLabel("Option B", { exact: true }).fill("Rain");
  await teacher.getByLabel("Right answer A").check();
  await teacher.getByRole("button", { name: "Publish exercise" }).click();
  await teacher.goto(editor);
  const rows = teacher.getByRole("list", { name: "Exercises: Tides" });
  await expect(rows).toContainText("Published");

  await rows.getByRole("button", { name: "Unpublish exercise: Brackish water" }).click();
  await expect(teacher.getByRole("heading", { name: "Edit subject: Estuaries" })).toBeVisible();
  await expect(teacher.getByRole("list", { name: "Exercises: Tides" })).toContainText("Draft");
  await student.goto("/catalog");
  await student.getByRole("link", { name: "Open subject: Estuaries" }).click();
  await student.locator("details", { hasText: "Tides" }).locator("summary").click();
  await expect(student.getByRole("link", { name: "Brackish water" })).toHaveCount(0);

  await teacher.getByRole("link", { name: "Delete exercise: Brackish water" }).click();
  await teacher.getByRole("dialog", { name: "Delete \"Brackish water\"?" }).getByRole("button", { name: "Delete exercise" }).click();
  await expect(teacher.getByRole("heading", { name: "Edit subject: Estuaries" })).toBeVisible();
  await expect(teacher.getByRole("group", { name: "Exercises: Tides" })).toContainText("No exercises here yet.");
  await expect(teacher.getByRole("list", { name: "Exercise history" })).toContainText("Deleted: Brackish water");
  await teacher.goto("/teacher/catalog");
  await expect(auditLog(teacher).getByRole("listitem").nth(0)).toContainText("Exercise deleted: Brackish water");
  await expect(auditLog(teacher).getByRole("listitem").nth(1)).toContainText("Exercise unpublished: Brackish water");
});
