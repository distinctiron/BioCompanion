import { test, expect } from "@playwright/test";

test("Teacher builds a subject: creates it, adds and orders modules, publishes; a Student then sees it", async ({ page, browser }) => {
  await page.goto("/__check/sign-in?role=Teacher");
  await page.getByLabel("Subject title").fill("Zoology");
  await page.getByLabel("Level").fill("3.g");
  await page.getByRole("button", { name: "Create subject" }).click();
  await expect(page.getByRole("heading", { name: "Edit subject: Zoology" })).toBeVisible();
  for (const name of ["Mammals", "Birds"]) {
    await page.getByLabel("Module name").fill(name);
    await page.getByRole("button", { name: "Add module" }).click();
  }
  const items = page.getByRole("list", { name: "Modules" }).getByRole("listitem");
  await expect(items.nth(0)).toContainText("Mammals");
  await page.getByRole("button", { name: "Move Birds up" }).click();
  await expect(items.nth(0)).toContainText("Birds");

  const student = await (await browser.newContext()).newPage();
  await student.goto("/__check/sign-in?role=Student");
  await expect(student.getByText("Zoology")).toHaveCount(0);

  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Published", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("list", { name: "Publish history" })).toContainText("Zoology");
  await student.reload();
  await expect(student.getByText("Zoology")).toBeVisible();
  await expect(student.getByRole("combobox", { name: "Level" }).locator("option", { hasText: "3.g" })).toHaveCount(1);
});

test("Browse the catalog and open a subject (Student)", async ({ page }) => {
  // 1. Sign in
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await page.goto("/__check/sign-in?role=Student");
  // 2. Browse subjects
  await expect(page.getByRole("heading", { name: "Subjects" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Cell Biology" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Genetics" })).toBeVisible();
  await expect(page.getByText("Hidden draft")).toHaveCount(0);
  const levels = page.getByRole("combobox", { name: "Level" });
  const options = await levels.locator("option").allTextContents();
  expect(options).toEqual(expect.arrayContaining(["All levels", "1.g", "2.g"]));
  expect(options).not.toContain("A-Level biology"); // only the draft has it
  await levels.selectOption("2.g");
  await expect(page.getByRole("heading", { name: "Genetics" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Cell Biology" })).toHaveCount(0);
  // the filter only narrows: the other subject still opens
  expect((await page.request.get("/catalog?level=2.g")).status()).toBe(200);
  await levels.selectOption("");
  await expect(page.getByRole("heading", { name: "Cell Biology" })).toBeVisible();
  // 3. Open a subject
  await page.getByRole("link", { name: "Open subject: Cell Biology" }).click();
  await expect(page.getByRole("heading", { name: "Cell Biology", level: 1 })).toBeVisible();
  const s1 = page.getByText("Cell structure", { exact: false }).first();
  const mod = page.locator("details", { hasText: "Cell structure" });
  await expect(mod).not.toHaveAttribute("open", "");
  await mod.locator("summary").click();
  await expect(mod).toHaveAttribute("open", "");
  expect(page.url()).toMatch(/\/catalog\/[0-9a-f-]{36}$/);
  await expect(s1).toBeVisible();
  await mod.locator("summary").click();
  await expect(mod).not.toHaveAttribute("open", "");
  await page.getByRole("link", { name: "Catalog" }).first().click();
  await expect(page.getByRole("heading", { name: "Subjects" })).toBeVisible();
});

test("access: a Student cannot use the editing actions or open a draft; the Teacher's pages stay the Teacher's", async ({ page, browser }) => {
  const teacher = await (await browser.newContext()).newPage();
  await teacher.goto("/__check/sign-in?role=Teacher");
  await teacher.getByRole("link", { name: "Hidden draft" }).click();
  const id = teacher.url().split("/").pop()!;
  await teacher.goto("/teacher/catalog");

  await page.goto("/__check/sign-in?role=Student");
  const r = page.request;
  expect((await r.post(`/api/catalog/subjects/${id}/publish`)).status()).toBe(403);
  expect((await r.post(`/api/catalog/subjects`, { form: { title: "x", level: "y" } })).status()).toBe(403);
  expect((await r.post(`/api/catalog/subjects/${id}`, { form: { title: "x", level: "y" } })).status()).toBe(403);
  expect((await r.post(`/api/catalog/subjects/${id}/modules`, { form: { name: "x" } })).status()).toBe(403);
  expect((await r.delete(`/api/catalog/subjects/${id}`)).status()).toBe(403);
  expect((await r.get(`/catalog/${id}`)).status()).toBe(404);
  expect((await r.get(`/teacher/catalog`)).status()).toBe(404);
  // the draft is still a draft
  await page.goto("/catalog");
  await expect(page.getByText("Hidden draft")).toHaveCount(0);

  // not signed in: no editing either
  const anon = await browser.newContext();
  expect((await anon.request.post(`/api/catalog/subjects/${id}/publish`)).status()).toBe(401);
  expect((await anon.request.get(`/catalog/${id}`, { maxRedirects: 0 })).status()).toBe(307);
});

// The rest of "One person reaching what is not theirs" (spec/architecture.md) needs pages that later tickets build.
test.fixme("threat: another student's conversation answers 404", async () => {});
test.fixme("threat: ClassProgress, QuestionQueue and FlaggedAnswers show no student name, email or id", async () => {});
test.fixme("threat: an unpublished lesson, exercise or media file answers 404", async () => {});
test.fixme("threat: removing a student answers 403 for a Student", async () => {});
test.fixme("threat: a draft in preview mode answers 404", async () => {});
