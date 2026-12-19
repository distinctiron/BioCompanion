import { test, expect, type Browser } from "@playwright/test";

async function as(browser: Browser, role: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`/__check/sign-in?role=${role}`);
  return page;
}

const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAEBgIApD5fRAAAAABJRU5ErkJggg==", "base64");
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

async function upload(page: import("@playwright/test").Page, title: string, name: string, mimeType: string, buffer: Buffer) {
  await page.getByLabel("Title").fill(title);
  await page.locator('input[type="file"]').setInputFiles({ name, mimeType, buffer });
  await page.getByRole("button", { name: "Upload", exact: true }).click();
}

test("Build a subject with visualizations (Teacher), then explore one (Student)", async ({ page, browser }) => {
  // 1. Sign in (page Login)
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await page.goto("/__check/sign-in?role=Teacher");
  // 2. Organize modules (page CatalogEditor)
  await page.getByLabel("Subject title").fill("Anatomy");
  await page.getByRole("button", { name: "Create subject" }).click();
  await page.getByLabel("Module name").fill("The heart");
  await page.getByRole("button", { name: "Add module" }).click();
  // 4. Upload a visualization (page MediaUpload): a .png that is really HTML is refused
  await page.getByRole("link", { name: "Media" }).first().click();
  await expect(page.getByRole("heading", { name: "Upload a visualization" })).toBeVisible();
  await upload(page, "Sneaky", "sneaky.png", "image/png", Buffer.from("<html><script>alert(1)</script></html>"));
  await expect(page.locator(".alert.error")).toContainText("contents are not what its name says");
  await expect(page.getByText("Sneaky")).toHaveCount(0);
  await upload(page, "Heart diagram", "heart.png", "image/png", PIXEL);
  await expect(page.getByRole("status")).toContainText("Uploaded");
  await upload(page, "Heart model", "heart.glb", "model/gltf-binary", glb());
  await expect(page.getByRole("status")).toContainText("Uploaded");
  const library = page.getByRole("list", { name: "Visualization library" });
  await expect(library.getByRole("listitem")).toHaveCount(3); // the seeded picture too
  await page.getByLabel("Search visualizations").fill("heart");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(library.getByRole("listitem")).toHaveText([/Heart model.*3D model/, /Heart diagram.*Image/]);
  // 3. Write the lesson text and embed content (page CatalogEditor)
  await page.getByRole("link", { name: "Back to catalog" }).click();
  await page.getByRole("link", { name: /Anatomy/ }).first().click();
  await page.getByRole("form", { name: "Add lesson: The heart" }).getByLabel("Lesson title").fill("Chambers");
  await page.getByRole("button", { name: "Add lesson" }).click();
  const lesson = page.getByRole("form", { name: "Lesson: Chambers" });
  await lesson.getByLabel("Lesson text").fill("## Four chambers\nTwo atria and two ventricles.");
  await lesson.getByRole("button", { name: "Publish lesson" }).click();
  const embed = page.getByRole("form", { name: "Embed visualization: Chambers" });
  await embed.getByLabel("Visualization").selectOption({ label: "Heart diagram" });
  await embed.getByRole("button", { name: "Embed visualization" }).click();
  await page.getByRole("form", { name: "Embed visualization: Chambers" }).getByLabel("Visualization").selectOption({ label: "Heart model" });
  await page.getByRole("form", { name: "Embed visualization: Chambers" }).getByRole("button", { name: "Embed visualization" }).click();
  const placed = page.getByRole("list", { name: "Visualizations: Chambers" }).getByRole("listitem");
  await expect(placed).toHaveText([/Heart diagram/, /Heart model/]);
  await page.getByRole("button", { name: "Move Heart model up" }).click();
  await expect(placed).toHaveText([/Heart model/, /Heart diagram/]);
  await page.getByRole("button", { name: "Publish", exact: true }).click();

  // Student: a Draft-only visualization is not on SubjectDetail; the placed ones are
  const student = await as(browser, "Student");
  await student.getByRole("link", { name: "Open subject: Anatomy" }).click();
  // 1. Open a subject (page SubjectDetail)
  await expect(student.getByRole("heading", { name: "Visualizations" })).toBeVisible();
  await expect(student.getByText("Sneaky")).toHaveCount(0);
  await student.getByRole("link", { name: "View the visualization: Heart diagram" }).click();
  // 2. View the visualization (page Visualization)
  await expect(student.getByRole("heading", { name: "Heart diagram", level: 1 })).toBeVisible();
  const img = student.getByRole("img", { name: "Heart diagram" });
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
  // a link copied out of the app works, but not when altered or without its token
  const src = (await img.getAttribute("src"))!;
  expect((await student.request.get(src)).status()).toBe(200);
  expect((await student.request.get(src + "0")).status()).toBe(404);
  expect((await student.request.get(src.split("?")[0])).status()).toBe(404);
  // the model turns and zooms
  await student.goBack();
  await student.getByRole("link", { name: "View the visualization: Heart model" }).click();
  await expect(student.locator("model-viewer[camera-controls]")).toBeVisible();
  // embedded in the Lesson, in the order chosen, with a way to open it full size
  await student.goto(student.url().replace(/\/visualizations\/.*/, ""));
  await student.getByText("Module 1: The heart").click();
  await student.getByRole("link", { name: /Chambers/ }).click();
  await expect(student.getByRole("heading", { name: "Four chambers" })).toBeVisible();
  await expect(student.getByRole("region", { name: /Visualization:/ })).toHaveCount(2);
  await expect(student.getByRole("region", { name: /Visualization:/ }).first()).toHaveAccessibleName("Visualization: Heart model");
  await student.getByRole("link", { name: "Open full visualization" }).nth(1).click();
  await expect(student.getByRole("heading", { name: "Heart diagram", level: 1 })).toBeVisible();
});

test("One person reaching what is not theirs: a Student cannot edit, and cannot open drafts or unpublished media", async ({ browser }) => {
  const teacher = await as(browser, "Teacher");
  // a Draft lesson with a visualization that is placed only there
  await teacher.goto("/teacher/catalog");
  await teacher.getByRole("link", { name: /Genetics/ }).first().click();
  await expect(teacher.getByRole("heading", { name: /Edit subject: Genetics/ })).toBeVisible();
  const teacherUrl = new URL(teacher.url());
  const subjectId = teacherUrl.pathname.split("/").pop()!;
  await teacher.getByLabel("Lesson title").first().fill("Alleles (draft)");
  await teacher.getByRole("button", { name: "Add lesson" }).first().click();
  const draftId = (await teacher.getByRole("form", { name: "Lesson: Alleles (draft)" }).getAttribute("id"))!.replace("lesson-", "");
  await teacher.goto("/teacher/media");
  await upload(teacher, "Draft only picture", "d.png", "image/png", PIXEL);
  await teacher.goto(`/teacher/catalog/${subjectId}`);
  const embed = teacher.getByRole("form", { name: "Embed visualization: Alleles (draft)" });
  await embed.getByLabel("Visualization").selectOption({ label: "Draft only picture" });
  await embed.getByRole("button", { name: "Embed visualization" }).click();
  await teacher.goto("/teacher/media");
  const vizId = (await teacher.getByRole("listitem").filter({ hasText: "Draft only picture" }).getAttribute("id"))!.replace("viz-", "");

  const student = await as(browser, "Student");
  const api = student.request;
  const catalogUrls = ["/api/catalog/subjects", `/api/catalog/subjects/${subjectId}`, `/api/catalog/subjects/${subjectId}/publish`, `/api/catalog/lessons/${draftId}`, `/api/catalog/lessons/${draftId}/visualizations`, "/api/media"];
  for (const url of catalogUrls) {
    expect((await api.post(url, { form: { title: "x", action: "publish" } })).status(), `POST ${url}`).toBe(403);
  }
  expect((await api.delete(`/api/catalog/subjects/${subjectId}`)).status()).toBe(403);
  // drafts and unpublished content: 404, preview or not
  for (const url of [`/catalog/${subjectId}/lessons/${draftId}`, `/catalog/${subjectId}/lessons/${draftId}?preview=1`, "/catalog/00000000-0000-4000-8000-000000000000"]) {
    expect((await api.get(url)).status(), `GET ${url}`).toBe(404);
  }
  // the Student never sees the draft's picture, nor can open it by any address
  await student.goto(`/catalog/${subjectId}`);
  await expect(student.getByText("Draft only picture")).toHaveCount(0);
  expect((await api.get(`/catalog/${subjectId}/visualizations/${vizId}`)).status()).toBe(404);
  expect((await api.get(`/media/${vizId}`)).status()).toBe(404);
});
