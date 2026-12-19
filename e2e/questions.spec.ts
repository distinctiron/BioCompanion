import { test, expect, type Browser, type Page } from "@playwright/test";

async function as(browser: Browser, role: string, next = "/catalog", viewport?: { width: number; height: number }) {
  const context = await browser.newContext(viewport ? { viewport } : {});
  const page = await context.newPage();
  await page.goto(`/__check/sign-in?role=${role}&next=${next}`);
  return page;
}

/** Asks the Assistant one Question from the page the Student is on, and closes the modal once it is answered. */
async function ask(page: Page, text: string) {
  await page.getByRole("button", { name: "Assistant", exact: true }).click();
  const modal = page.getByRole("dialog", { name: "Assistant" });
  await modal.getByLabel("Message").fill(text);
  await modal.getByRole("button", { name: "Send" }).click();
  await expect(modal.getByRole("listitem").nth(1)).toContainText("stand-in answer");
  await modal.getByRole("button", { name: "Close" }).last().click();
  await expect(modal).toHaveCount(0);
}

const pastQuestions = (page: Page) => page.getByRole("list", { name: "Your past questions" });
const entry = (page: Page, question: string) => pastQuestions(page).getByRole("listitem").filter({ hasText: question });

test("Delete a past conversation (Student): open My questions, choose one, delete it and confirm", async ({ browser }) => {
  const student = await as(browser, "Student");
  await ask(student, "Is a virus alive?");
  // a new visit starts a new Conversation (closing the modal keeps the one it has, for follow-ups)
  await student.goto("/progress");
  await ask(student, "What does chlorophyll do?");

  // 1. Open My questions (Questions)
  await student.getByRole("link", { name: "My questions" }).click();
  await expect(student).toHaveURL(/\/questions$/);
  await expect(student.getByRole("heading", { name: "My past questions", level: 1 })).toBeVisible();
  await expect(student.getByRole("navigation", { name: "Menu" }).getByRole("link", { name: "My questions" })).toHaveAttribute("aria-current", "page");
  await expect(entry(student, "Is a virus alive?")).toContainText("Answered by assistant · Catalog");
  await expect(entry(student, "What does chlorophyll do?")).toContainText("Answered by assistant · Progress");
  await expect(entry(student, "Is a virus alive?").getByRole("link", { name: "View" })).toBeVisible();

  // 2. Choose a conversation (Questions): it opens to be read again
  await entry(student, "Is a virus alive?").getByRole("link", { name: "View" }).click();
  await expect(student.getByRole("heading", { name: "Is a virus alive?", level: 1 })).toBeVisible();
  const chat = student.getByRole("list", { name: "Conversation" });
  await expect(chat.getByRole("listitem").nth(0)).toContainText("You");
  await expect(chat.getByRole("listitem").nth(0)).toContainText("Is a virus alive?");
  await expect(chat.getByRole("listitem").nth(1)).toContainText("This is the stand-in answer.");

  // 3. Delete it and confirm (Questions): Delete opens the confirmation; Cancel deletes nothing
  await student.getByRole("link", { name: "Delete" }).click();
  const confirm = student.getByRole("dialog", { name: "Delete this conversation?" });
  await expect(confirm).toBeVisible();
  await expect(confirm).toContainText("Is a virus alive?");
  await expect(confirm.getByRole("alert")).toContainText("This cannot be undone");
  await expect(confirm.getByRole("alert")).toContainText("Deleting it also removes its questions from Question trends, which your teacher sees without your name.");
  await confirm.getByRole("link", { name: "Cancel" }).click();
  await expect(confirm).toHaveCount(0);
  await expect(entry(student, "Is a virus alive?")).toHaveCount(1);

  await entry(student, "Is a virus alive?").getByRole("link", { name: "Delete" }).click();
  await confirm.getByRole("button", { name: "Delete conversation" }).click();
  await expect(student.getByRole("status")).toContainText("The conversation was deleted.");
  await expect(entry(student, "Is a virus alive?")).toHaveCount(0);
  await expect(entry(student, "What does chlorophyll do?")).toHaveCount(1);
  await student.reload();
  await expect(entry(student, "Is a virus alive?")).toHaveCount(0);
});

test("Questions fits a phone's width", async ({ browser }) => {
  const student = await as(browser, "Student", "/questions", { width: 375, height: 700 });
  await expect(student.getByRole("heading", { name: "My past questions", level: 1 })).toBeVisible();
  await expect(pastQuestions(student).getByRole("listitem").first()).toBeVisible();
  expect(await student.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await pastQuestions(student).getByRole("listitem").first().getByRole("link", { name: "Delete" }).click();
  const box = (await student.getByRole("dialog", { name: "Delete this conversation?" }).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(375);
});

test("threat: a Student's request for another Student's conversation returns 404", async ({ browser }) => {
  // Ana asks; her Conversation's address is what she reaches it by.
  const ana = await as(browser, "Student");
  await ask(ana, "Why do leaves change colour?");
  await ana.goto("/questions");
  await entry(ana, "Why do leaves change colour?").getByRole("link", { name: "View" }).click();
  await expect(ana.getByRole("heading", { name: "Why do leaves change colour?", level: 1 })).toBeVisible();
  const address = new URL(ana.url()).pathname;
  const id = address.split("/").pop()!;

  // Another Student joins the class and signs in, then tries Ana's Conversation every way there is.
  const teacher = await as(browser, "Teacher", "/teacher/class");
  await teacher.getByLabel("Joining closes").fill("");
  await teacher.getByLabel("Close joining now").uncheck();
  await teacher.getByRole("button", { name: "Save" }).click();
  await expect(teacher.getByRole("status")).toContainText("Saved");
  await teacher.goto("/teacher/class/invite");
  const link = await teacher.getByRole("textbox", { name: "Link", exact: true }).inputValue();
  const other = await (await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": "198.51.100.22" } })).newPage();
  await other.goto(link);
  await other.getByRole("link", { name: "Continue" }).click();
  await other.getByLabel("First name").fill("Maya");
  await other.getByLabel("Last name").fill("Patel");
  await other.getByLabel("School email").fill(`maya${Date.now()}@school.example`);
  await other.getByLabel("Password", { exact: true }).fill("photosynthesis-42");
  await other.getByLabel("Confirm password").fill("photosynthesis-42");
  await other.getByLabel("I agree to the class rules and privacy notice").check();
  await other.getByRole("button", { name: "Create account and join class" }).click();
  await expect(other.getByRole("button", { name: "Sign out" })).toBeVisible();

  const page = await other.goto(address);
  expect(page?.status()).toBe(404);
  await expect(other.locator("body")).not.toContainText("Why do leaves change colour?");
  expect((await other.goto(`/questions?delete=${id}`))?.status()).toBe(404);
  expect((await other.request.post(`/api/assistant/conversations/${id}/delete`, { maxRedirects: 0 })).status()).toBe(404);
  // her own My questions does not list it, and following up in it through the Assistant is refused too
  await other.goto("/questions");
  await expect(other.locator("main")).not.toContainText("Why do leaves change colour?");
  const followUp = await other.request.post("/api/assistant", { data: { text: "And why?", path: "/questions", conversationId: id } });
  expect(await followUp.text()).toContain('"type":"not-found"');

  // Ana's Conversation is untouched, and nobody signed in reaches it at all
  expect((await ana.goto(address))?.status()).toBe(200);
  await expect(ana.getByRole("heading", { name: "Why do leaves change colour?", level: 1 })).toBeVisible();
  const stranger = await browser.newContext();
  expect((await stranger.request.get(address, { maxRedirects: 0 })).status()).not.toBe(200);
  expect((await stranger.request.post(`/api/assistant/conversations/${id}/delete`, { maxRedirects: 0 })).status()).toBe(401);
  // the Teacher has no way to it either
  expect((await teacher.goto(address))?.status()).toBe(404);
});

test("the scheduled job that expires old conversations keeps the ones under 12 months", async ({ browser }) => {
  const student = await as(browser, "Student");
  await ask(student, "What is a gene?");
  const job = await student.request.get("/api/jobs/expire-conversations");
  expect(job.status()).toBe(200);
  await student.goto("/questions");
  await expect(entry(student, "What is a gene?")).toHaveCount(1);
});
