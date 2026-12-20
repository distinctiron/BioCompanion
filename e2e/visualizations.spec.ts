import { closeSync, openSync, ftruncateSync } from "node:fs";
import { test, expect, type Browser, type Page } from "@playwright/test";

// Check mode seeds with fixed ids: the Cell Biology Subject, its Diffusion Lesson and the picture placed in it.
const CELL = "/catalog/00000000-0000-4000-8000-000000000004";
const DIFFUSION = `${CELL}/lessons/00000000-0000-4000-8000-00000000000b`;
const PARTICLES = `${CELL}/visualizations/00000000-0000-4000-8000-000000001000`;
const CELL_EDITOR = "/teacher/catalog/00000000-0000-4000-8000-000000000004";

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
  // other flows share the check server and may have uploaded their own, so look for these by name
  for (const title of ["Heart model", "Heart diagram", "Particles crossing a membrane"]) // the seeded picture too
    await expect(library.getByRole("listitem").filter({ hasText: title })).toHaveCount(1);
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
  // (the Subject may already hold Lessons, so its Lesson forms come first: use the add form of its first Module)
  const addLesson = teacher.getByRole("form", { name: /^Add lesson: / }).first();
  await addLesson.getByLabel("Lesson title").fill("Alleles (draft)");
  await addLesson.getByRole("button", { name: "Add lesson" }).click();
  const draftId = (await teacher.getByRole("form", { name: "Lesson: Alleles (draft)" }).getAttribute("id"))!.replace("lesson-", "");
  await teacher.goto("/teacher/media");
  await upload(teacher, "Draft only picture", "d.png", "image/png", PIXEL);
  await expect(teacher.getByRole("status")).toContainText("Uploaded");
  await teacher.goto(`/teacher/catalog/${subjectId}`);
  const embed = teacher.getByRole("form", { name: "Embed visualization: Alleles (draft)" });
  await embed.getByLabel("Visualization").selectOption({ label: "Draft only picture" });
  await embed.getByRole("button", { name: "Embed visualization" }).click();
  await teacher.goto("/teacher/media");
  const vizId = (await teacher.getByRole("listitem").filter({ hasText: "Draft only picture" }).getAttribute("id"))!.replace("viz-", "");

  const student = await as(browser, "Student");
  const api = student.request;
  const catalogUrls = ["/api/catalog/subjects", `/api/catalog/subjects/${subjectId}`, `/api/catalog/subjects/${subjectId}/publish`, `/api/catalog/lessons/${draftId}`, `/api/catalog/lessons/${draftId}/visualizations`, "/api/media", "/api/media/done"];
  for (const url of catalogUrls) {
    expect((await api.post(url, { form: { title: "x", action: "publish" } })).status(), `POST ${url}`).toBe(403);
  }
  expect((await api.post(`/api/catalog/subjects/${subjectId}/delete`, { maxRedirects: 0 })).status()).toBe(403);
  expect((await api.put("/api/media/file", { data: PIXEL })).status()).toBe(403);
  // drafts and unpublished content: 404, preview or not
  for (const url of [`/catalog/${subjectId}/lessons/${draftId}`, `/catalog/${subjectId}/lessons/${draftId}?preview=1`, "/catalog/00000000-0000-4000-8000-000000000000"]) {
    expect((await api.get(url)).status(), `GET ${url}`).toBe(404);
  }
  // the Student never sees the draft's picture, nor can open it by any address
  await student.goto(`/catalog/${subjectId}`);
  await expect(student.getByText("Draft only picture")).toHaveCount(0);
  expect((await api.get(`/catalog/${subjectId}/visualizations/${vizId}`)).status()).toBe(404);
  expect((await api.get(`/media/${vizId}`)).status()).toBe(404);
  // no page the Student can open carries a link to the draft's picture, and a link the app made for another picture does not open it
  const links = await mediaLinks(student, [`/catalog/${subjectId}`, CELL, DIFFUSION, PARTICLES]);
  expect(links.length).toBeGreaterThan(0);
  expect(links.filter((l) => l.includes(vizId))).toEqual([]);
  const token = new URL(links[0], "http://app").searchParams.get("t");
  expect((await api.get(links[0])).status()).toBe(200);
  expect((await api.get(`/media/${vizId}?t=${token}`)).status()).toBe(404);
  // The threat's other Verify lines (another student's conversation, removing a student from the
  // class, ClassProgress, QuestionQueue and FlaggedAnswers) are tested with those pages, in their own tickets.
});

/** Every media link on the pages a Student opens. */
async function mediaLinks(page: Page, urls: string[]) {
  const seen: string[] = [];
  for (const url of urls) {
    await page.goto(url);
    seen.push(...(await page.locator("[src*='/media/']").evaluateAll((els) => els.map((e) => e.getAttribute("src")!))));
  }
  return seen;
}

test("The seeded Subject, Lesson and Visualization are reached from the Catalog, at the same addresses every time", async ({ page, browser }) => {
  await page.goto(`/__check/sign-in?role=Student&next=/catalog`);
  await page.getByRole("link", { name: "Open subject: Cell Biology" }).click();
  // SubjectDetail
  await expect(page).toHaveURL(CELL);
  await expect(page.getByRole("heading", { name: "Cell Biology", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "View the visualization: Particles crossing a membrane" })).toBeVisible();
  // Lesson, with the picture embedded
  await page.getByText("Module 2: Membranes").click();
  await page.getByRole("link", { name: /Diffusion/ }).click();
  await expect(page).toHaveURL(DIFFUSION);
  const embedded = page.getByRole("region", { name: "Visualization: Particles crossing a membrane" });
  await expect(embedded.getByRole("img", { name: "Particles crossing a membrane" })).toBeVisible();
  // Visualization
  await embedded.getByRole("link", { name: "Open full visualization" }).click();
  await expect(page).toHaveURL(PARTICLES);
  await expect(page.getByRole("heading", { name: "Particles crossing a membrane", level: 1 })).toBeVisible();
  const img = page.getByRole("img", { name: "Particles crossing a membrane" });
  await expect.poll(() => img.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole("link", { name: "Back to subject" }).click();
  await expect(page).toHaveURL(CELL);
  // CatalogEditor, for the Teacher
  const teacher = await as(browser, "Teacher");
  await teacher.getByRole("link", { name: /Cell Biology/ }).first().click();
  await expect(teacher).toHaveURL(CELL_EDITOR);
  await expect(teacher.getByRole("heading", { name: /Edit subject: Cell Biology/ })).toBeVisible();
  await expect(teacher.getByRole("list", { name: "Visualizations: Diffusion" }).getByRole("listitem")).toHaveText([/Particles crossing a membrane/]);
});

test("A media link copied out of the app stops working after 15 minutes", async ({ page }) => {
  await page.goto(`/__check/sign-in?role=Student&next=${PARTICLES}`);
  const src = (await page.getByRole("img", { name: "Particles crossing a membrane" }).getAttribute("src"))!;
  try {
    expect((await page.request.get(src)).status()).toBe(200);
    await page.request.get("/__check/clock?ahead=14");
    expect((await page.request.get(src)).status()).toBe(200);
    await page.request.get("/__check/clock?ahead=16");
    expect((await page.request.get(src)).status()).toBe(404);
  } finally {
    await page.request.get("/__check/clock?ahead=0");
  }
  // a fresh page makes a fresh link
  await page.reload();
  const fresh = (await page.getByRole("img", { name: "Particles crossing a membrane" }).getAttribute("src"))!;
  expect((await page.request.get(fresh)).status()).toBe(200);
});

test("A file over 200 MB is refused at upload", async ({ page }, testInfo) => {
  const big = testInfo.outputPath("big.mp4");
  const fd = openSync(big, "w");
  ftruncateSync(fd, 200 * 1024 * 1024 + 1); // sparse: takes no room on disk
  closeSync(fd);
  await page.goto("/__check/sign-in?role=Teacher&next=/teacher/media");
  await page.getByLabel("Title").fill("Too big");
  await page.locator('input[type="file"]').setInputFiles(big);
  await page.getByRole("button", { name: "Upload", exact: true }).click();
  await expect(page.locator(".alert.error")).toContainText("larger than 200 MB");
  await expect(page.getByRole("list", { name: "Visualization library" })).not.toContainText("Too big");
});
