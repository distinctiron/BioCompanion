import { test, expect, type Browser } from "@playwright/test";

async function as(browser: Browser, role: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/__check/sign-in?role=${role}`);
  return page;
}

test("Browse the catalog, open a subject, and open a lesson (Student)", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await page.goto("/__check/sign-in?role=Student");
  await expect(page.getByRole("heading", { name: "Subjects" })).toBeVisible();
  await page.getByRole("link", { name: "Open subject: Cell Biology" }).click();
  const mod = page.locator("details", { hasText: "Membranes" });
  await mod.locator("summary").click();
  // a Draft lesson is not listed; a Published one is, not yet Done
  await expect(page.getByText("Osmosis (unfinished)")).toHaveCount(0);
  const row = mod.getByRole("listitem").filter({ hasText: "Lesson 1: Diffusion" });
  await expect(row).toContainText("Not started");
  await row.getByRole("link", { name: /Diffusion/ }).click();
  await expect(page.getByRole("heading", { name: "Diffusion", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What is diffusion?" })).toBeVisible();
  await expect(page.getByText("Particles spread from a crowded side")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Factors that affect the rate" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("Cell Biology");
  // opened, so Done
  await page.getByRole("link", { name: "Cell Biology" }).first().click();
  await page.locator("details", { hasText: "Membranes" }).locator("summary").click();
  await expect(page.locator("details", { hasText: "Membranes" }).getByRole("listitem").filter({ hasText: "Lesson 1: Diffusion" })).toContainText("Done");
  // Dansk: labels change, the Teacher's content does not
  await page.getByRole("link", { name: /Diffusion/ }).click();
  await page.getByRole("button", { name: /Language/ }).click();
  await page.getByRole("menuitemradio", { name: "Dansk" }).click();
  await expect(page.getByRole("heading", { name: "Diffusion", level: 1 })).toBeVisible();
  await expect(page.getByText("Particles spread from a crowded side")).toBeVisible();
  await expect(page.getByRole("link", { name: "Katalog" }).first()).toBeVisible();
  // the choice is kept for the person: put it back for the tests that follow
  await page.getByRole("button", { name: /Sprog|Language/ }).click();
  await page.getByRole("menuitemradio", { name: "English" }).click();
  await expect(page.getByRole("link", { name: "Catalog" }).first()).toBeVisible();
});

test("Build a subject: write a lesson, publish it, edit it; Students see edits only after Publish again", async ({ page, browser }) => {
  // 1. Sign in (page Login)
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await page.goto("/__check/sign-in?role=Teacher");
  // 2. Organize modules (page CatalogEditor)
  await page.getByLabel("Subject title").fill("Ecology");
  await page.getByRole("button", { name: "Create subject" }).click();
  await page.getByLabel("Module name").fill("Habitats");
  await page.getByRole("button", { name: "Add module" }).click();
  await page.getByLabel("Module name").fill("Food webs");
  await page.getByRole("button", { name: "Add module" }).click();
  const modules = page.getByRole("list", { name: "Modules" }).getByRole("listitem");
  await expect(modules).toHaveText([/1\. Habitats/, /2\. Food webs/]);
  await page.getByRole("button", { name: "Move Food webs up" }).click();
  await expect(modules).toHaveText([/1\. Food webs/, /2\. Habitats/]);
  await expect(page.getByRole("region", { name: "Module 1: Food webs" })).toBeVisible();
  // 3. Write the lesson text (page CatalogEditor)
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  const addLesson = page.getByRole("form", { name: "Add lesson: Food webs" });
  await addLesson.getByLabel("Lesson title").fill("Producers");
  await addLesson.getByRole("button", { name: "Add lesson" }).click();
  const form = page.getByRole("form", { name: "Lesson: Producers" });
  await expect(form).toContainText("Draft");
  await form.getByLabel("Lesson text").fill("## Plants\nThey make sugar.\n\n<script>window.hacked=1</script><b>bold</b>");
  await form.getByRole("button", { name: "Publish lesson" }).click();
  await expect(page.getByRole("form", { name: "Lesson: Producers" })).toContainText("Published");

  const student = await as(browser, "Student");
  await student.getByRole("link", { name: "Open subject: Ecology" }).click();
  // the Module order is as the Teacher set it
  await expect(student.locator("details.module summary")).toHaveText([/^Module 1: Food webs/, /^Module 2: Habitats/]);
  await student.locator("details", { hasText: "Food webs" }).locator("summary").click();
  await student.getByRole("link", { name: /Producers/ }).click();
  // the Teacher's text as written: heading, paragraph, and markup shown as text
  await expect(student.getByRole("heading", { name: "Producers", level: 1 })).toBeVisible();
  await expect(student.getByRole("heading", { name: "Plants" })).toBeVisible();
  await expect(student.getByText("They make sugar.", { exact: true })).toBeVisible();
  await expect(student.getByText("<b>bold</b>", { exact: false })).toBeVisible(); // shown as text, not HTML
  expect(await student.evaluate(() => (window as unknown as { hacked?: number }).hacked)).toBeUndefined();
  const url = student.url();

  await page.getByRole("form", { name: "Lesson: Producers" }).getByLabel("Lesson text").fill("Changed text");
  await page.getByRole("form", { name: "Lesson: Producers" }).getByRole("button", { name: "Save draft" }).click();
  await student.goto(url);
  await expect(student.getByText("They make sugar.")).toBeVisible();
  await expect(student.getByText("Changed text")).toHaveCount(0);
  await page.getByRole("form", { name: "Lesson: Producers" }).getByRole("button", { name: "Publish lesson" }).click();
  await student.goto(url);
  await expect(student.getByText("Changed text")).toBeVisible();
});

test("access: Students cannot edit lessons or open drafts", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  await teacher.getByRole("link", { name: "Cell Biology" }).click();
  const subject = teacher.url().split("/").pop()!;
  const draftId = (await teacher.locator('form[aria-label="Lesson: Osmosis (unfinished)"]').getAttribute("id"))!.replace("lesson-", "");
  await teacher.goto("/teacher/catalog");
  await teacher.getByRole("link", { name: "Hidden draft" }).click();
  const hiddenSubject = teacher.url().split("/").pop()!;
  const hiddenLesson = (await teacher.locator('form[id^="lesson-"]').getAttribute("id"))!.replace("lesson-", "");

  const student = await as(browser, "Student");
  const r = student.request;
  expect((await r.post(`/api/catalog/lessons/${draftId}`, { form: { title: "x", body: "y", action: "publish" } })).status()).toBe(403);
  expect((await r.post(`/api/catalog/modules/${draftId}/lessons`, { form: { title: "x" } })).status()).toBe(403);
  expect((await r.get(`/catalog/${subject}/lessons/${draftId}`)).status()).toBe(404);
  expect((await r.get(`/catalog/${subject}/lessons/${draftId}?preview=1`)).status()).toBe(404);
  expect((await r.get(`/catalog/${hiddenSubject}/lessons/${hiddenLesson}`)).status()).toBe(404);
  expect((await r.get(`/catalog/${subject}/lessons/not-an-id`)).status()).toBe(404);
  expect((await r.get(`/teacher/catalog/${subject}`)).status()).toBe(404);
  const anon = await browser.newContext();
  expect((await anon.request.post(`/api/catalog/lessons/${draftId}`, { form: { title: "x" } })).status()).toBe(401);
});
