import { test, expect, type Browser } from "@playwright/test";

const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAEBgIApD5fRAAAAABJRU5ErkJggg==", "base64");

async function as(browser: Browser, role: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/__check/sign-in?role=${role}`);
  return page;
}

test("Delete a visualization from the library (Teacher)", async ({ page, browser }) => {
  // Set up: a picture placed in two Lessons of a published Subject, which a Student can see
  await page.goto("/__check/sign-in?role=Teacher&next=/teacher/media");
  await page.getByLabel("Title").fill("Stoma close-up");
  await page.locator('input[type="file"]').setInputFiles({ name: "stoma.png", mimeType: "image/png", buffer: PIXEL });
  await page.getByRole("button", { name: "Upload", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Uploaded");
  await page.goto("/teacher/catalog");
  await page.getByLabel("Subject title").fill("Botany");
  await page.getByRole("button", { name: "Create subject" }).click();
  await page.getByLabel("Module name").fill("Leaves");
  await page.getByRole("button", { name: "Add module" }).click();
  for (const title of ["Stomata", "Gas exchange"]) {
    await page.getByRole("form", { name: "Add lesson: Leaves" }).getByLabel("Lesson title").fill(title);
    await page.getByRole("button", { name: "Add lesson" }).click();
    await page.getByRole("form", { name: `Lesson: ${title}` }).getByRole("button", { name: "Publish lesson" }).click();
    const embed = page.getByRole("form", { name: `Embed visualization: ${title}` });
    await embed.getByLabel("Visualization").selectOption({ label: "Stoma close-up" });
    await embed.getByRole("button", { name: "Embed visualization" }).click();
    await expect(page.getByRole("list", { name: `Visualizations: ${title}` }).getByRole("listitem")).toHaveText([/Stoma close-up/]);
  }
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  const student = await as(browser, "Student");
  await student.getByRole("link", { name: "Open subject: Botany" }).click();
  await expect(student.getByRole("heading", { name: "Botany", level: 1 })).toBeVisible();
  const subjectUrl = student.url();
  await student.getByRole("link", { name: "View the visualization: Stoma close-up" }).click();
  await expect(student.getByRole("heading", { name: "Stoma close-up", level: 1 })).toBeVisible();
  const vizUrl = student.url();
  expect(vizUrl).toContain("/visualizations/");

  // 1. Find the visualization in the library (page MediaUpload)
  await page.getByRole("link", { name: "Media" }).first().click();
  await expect(page.getByRole("heading", { name: "Upload a visualization" })).toBeVisible();
  await page.getByLabel("Search visualizations").fill("stoma");
  await page.getByRole("button", { name: "Search" }).click();
  const library = page.getByRole("list", { name: "Visualization library" });
  await expect(library.getByRole("listitem")).toHaveText([/Stoma close-up.*Image · used in Gas exchange, Stomata/]);

  // 2. Choose to delete it (page MediaUpload)
  await library.getByRole("listitem").filter({ hasText: "Stoma close-up" }).getByRole("link", { name: "Delete" }).click();

  // 3. See the lessons where it is used and confirm (page MediaUpload)
  const dialog = page.getByRole("dialog", { name: 'Delete "Stoma close-up"?' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("This visualization is used in these lessons:");
  await expect(dialog.getByRole("listitem")).toHaveText([/Lesson 1: Stomata\s*Botany · Module 1: Leaves/, /Lesson 2: Gas exchange\s*Botany · Module 1: Leaves/]);
  await expect(dialog.getByRole("alert")).toContainText("This cannot be undone");
  await expect(dialog.getByRole("alert")).toContainText("It will be removed from the library and from every lesson listed above.");
  // nothing is deleted until the Teacher confirms
  await dialog.getByRole("link", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(library.getByRole("listitem")).toHaveText([/Stoma close-up/]);
  await library.getByRole("listitem").filter({ hasText: "Stoma close-up" }).getByRole("link", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete visualization" }).click();
  await expect(page.getByRole("status")).toContainText("The visualization was deleted");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Visualization library" }).getByText("Stoma close-up")).toHaveCount(0);
  // gone from both Lessons in the editor
  await page.getByRole("link", { name: "Back to catalog" }).click();
  await page.getByRole("link", { name: /Botany/ }).first().click();
  await expect(page.getByRole("list", { name: "Visualizations: Stomata" }).getByRole("listitem")).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Visualizations: Gas exchange" }).getByRole("listitem")).toHaveCount(0);

  // Students no longer see it anywhere
  await student.goto(subjectUrl);
  await expect(student.getByText("Stoma close-up")).toHaveCount(0);
  await student.getByText("Module 1: Leaves").click();
  await student.getByRole("link", { name: /Stomata/ }).click();
  await expect(student.getByRole("heading", { name: "Stomata" }).first()).toBeVisible();
  await expect(student.getByRole("region", { name: /Visualization:/ })).toHaveCount(0);
  expect((await student.request.get(vizUrl)).status()).toBe(404);
});

test("A visualization used in no lesson says so before it is deleted", async ({ page }) => {
  await page.goto("/__check/sign-in?role=Teacher&next=/teacher/media");
  await page.getByLabel("Title").fill("Unused sketch");
  await page.locator('input[type="file"]').setInputFiles({ name: "u.png", mimeType: "image/png", buffer: PIXEL });
  await page.getByRole("button", { name: "Upload", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Uploaded");
  await page.getByRole("list", { name: "Visualization library" }).getByRole("listitem").filter({ hasText: "Unused sketch" }).getByRole("link", { name: "Delete" }).click();
  const dialog = page.getByRole("dialog", { name: 'Delete "Unused sketch"?' });
  await expect(dialog).toContainText("This visualization is not used in any lesson.");
  await dialog.getByRole("button", { name: "Delete visualization" }).click();
  await expect(page.getByRole("status")).toContainText("The visualization was deleted");
  await expect(page.getByText("Unused sketch")).toHaveCount(0);
});

test("Only the Teacher can delete a visualization", async ({ browser }) => {
  const SEEDED = "00000000-0000-4000-8000-000000001000";
  const student = await as(browser, "Student");
  expect((await student.request.get(`/teacher/media?delete=${SEEDED}`)).status()).toBe(404);
  expect((await student.request.post(`/api/media/${SEEDED}/delete`)).status()).toBe(403);
  await student.goto(`/catalog/00000000-0000-4000-8000-000000000004/visualizations/${SEEDED}`);
  await expect(student.getByRole("heading", { name: "Particles crossing a membrane", level: 1 })).toBeVisible();
});
