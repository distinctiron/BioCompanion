import { readFile } from "node:fs/promises";
import { test, expect, type Browser, type Page } from "@playwright/test";

async function as(browser: Browser, role: string, next: string, viewport?: { width: number; height: number }) {
  const context = await browser.newContext(viewport ? { viewport } : {});
  const page = await context.newPage();
  await page.goto(`/__check/sign-in?role=${role}&next=${next}`);
  return page;
}

const menu = (page: Page) => page.getByRole("navigation", { name: "Menu" });

/** A Student of their own, joined through the Invite link, so deleting them leaves the seeded Student for the other tests. */
async function newStudent(browser: Browser, email: string, password: string): Promise<Page> {
  const teacher = await as(browser, "Teacher", "/teacher/class");
  await teacher.getByLabel("Joining closes").fill("");
  await teacher.getByLabel("Close joining now").uncheck();
  await teacher.getByRole("button", { name: "Save" }).click();
  await expect(teacher.getByRole("status")).toContainText("Saved");
  await teacher.goto("/teacher/class/invite");
  const link = await teacher.getByRole("textbox", { name: "Link", exact: true }).inputValue();
  await teacher.context().close();
  const context = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": "198.51.100.27" } });
  const student = await context.newPage();
  await student.goto(link);
  await expect(student.locator("main").getByRole("status")).toContainText("Code accepted");
  await student.getByRole("link", { name: "Continue" }).click();
  await student.getByLabel("First name").fill("Maya");
  await student.getByLabel("Last name").fill("Patle");
  await student.getByLabel("School email").fill(email);
  await student.getByLabel("Password", { exact: true }).fill(password);
  await student.getByLabel("Confirm password").fill(password);
  await student.getByLabel("I agree to the class rules and privacy notice").check();
  await student.getByRole("button", { name: "Create account and join class" }).click();
  await expect(student).toHaveURL(/\/catalog/);
  return student;
}

test("Manage my account, as Student: open it from the side menu, change the language, download my data", async ({ browser }) => {
  const student = await as(browser, "Student", "/catalog");

  // 1. Open My account from the side menu (MyAccount): it is in the menu on every Student page
  for (const path of ["/progress", "/questions", "/catalog"]) {
    await student.goto(path);
    await expect(menu(student).getByRole("link", { name: "My account" })).toBeVisible();
  }
  await menu(student).getByRole("link", { name: "My account" }).click();
  await expect(student).toHaveURL(/\/account$/);
  await expect(student.getByRole("heading", { name: "My account", level: 1 })).toBeVisible();
  await expect(menu(student).getByRole("link", { name: "My account" })).toHaveAttribute("aria-current", "page");
  const profile = student.getByRole("region", { name: "Profile" });
  await expect(profile.getByLabel("Name")).toHaveValue("Ana Jensen");
  await expect(profile).toContainText("ana@biology.example");
  await expect(profile).toContainText("Your school email cannot be changed.");
  await expect(profile).toContainText(/Class: .+ · joined /);
  await expect(profile.getByRole("textbox", { name: /email/i })).toHaveCount(0);
  await expect(student.getByRole("region", { name: "Privacy" })).toContainText("Only you see your individual exercise results.");

  // 2. Change the app language (MyAccount): the labels switch at once, and back
  const language = student.getByRole("region", { name: "Language" });
  await expect(language).toContainText("Lessons and exercises appear in the language your teacher wrote them in.");
  await language.getByLabel("App language").selectOption({ label: "Dansk" });
  await expect(student.getByRole("heading", { name: "Min konto", level: 1 })).toBeVisible();
  await expect(menu(student).getByRole("link", { name: "Katalog" })).toBeVisible();
  await expect(student.getByLabel("Appens sprog")).toHaveValue("da");
  await student.reload();
  await expect(student.getByRole("heading", { name: "Min konto", level: 1 })).toBeVisible();
  await student.getByLabel("Appens sprog").selectOption({ label: "English" });
  await expect(student.getByRole("heading", { name: "My account", level: 1 })).toBeVisible();
  await expect(menu(student).getByRole("link", { name: "Catalog" })).toBeVisible();

  // 3. Download my data (MyAccount): account details, Attempts, Flags and Conversations
  const data = student.getByRole("region", { name: "Your data" });
  await expect(data).toContainText("Download your progress, exercise results and assistant conversations as a file.");
  const [download] = await Promise.all([student.waitForEvent("download"), data.getByRole("link", { name: "Download my data" }).click()]);
  expect(download.suggestedFilename()).toMatch(/\.json$/);
  const file = JSON.parse(await readFile((await download.path())!, "utf8"));
  expect(file.account).toMatchObject({ name: "Ana Jensen", email: "ana@biology.example" });
  expect(file.attempts.length).toBeGreaterThan(0);
  expect(Array.isArray(file.flags)).toBe(true);
  expect(file.conversations.length).toBeGreaterThan(0);
  expect(file.conversations[0].messages[0].content).toBeTruthy();
  expect(JSON.stringify(file)).not.toContain("password");
});

test("Manage my account, as Student: correct my name, change my password, and delete my account after confirming", async ({ browser }) => {
  const email = `maya${Date.now()}@school.example`;
  const student = await newStudent(browser, email, "photosynthesis-42");
  await menu(student).getByRole("link", { name: "My account" }).click();
  const profile = student.getByRole("region", { name: "Profile" });

  // correct the name
  await profile.getByLabel("Name").fill("Maya Patel");
  await profile.getByRole("button", { name: "Save name" }).click();
  await expect(student.locator("main").getByRole("status")).toContainText("Your name is saved.");
  await expect(student.getByRole("region", { name: "Profile" }).getByLabel("Name")).toHaveValue("Maya Patel");

  // change the password: the current one is needed
  const password = student.getByRole("region", { name: "Change password" });
  await password.getByLabel("Current password").fill("not-my-password");
  await password.getByLabel("New password").fill("chlorophyll-77");
  await password.getByRole("button", { name: "Change password" }).click();
  await expect(student.locator("main").getByRole("alert")).toContainText("The current password is not right.");
  await password.getByLabel("Current password").fill("photosynthesis-42");
  await password.getByLabel("New password").fill("chlorophyll-77");
  await password.getByRole("button", { name: "Change password" }).click();
  await expect(student.locator("main").getByRole("status")).toContainText("Your password is changed.");

  // 4. Delete my account after confirming (MyAccount): Cancel deletes nothing; DELETE must be typed
  const danger = student.getByRole("region", { name: "Delete account" });
  await expect(danger).toContainText("It cannot be undone.");
  await danger.getByRole("link", { name: "Delete my account" }).click();
  const confirm = student.getByRole("dialog", { name: "Delete your account?" });
  await expect(confirm).toContainText("Everything you stored will be removed and you will leave the class.");
  await confirm.getByRole("link", { name: "Cancel" }).click();
  await expect(confirm).toHaveCount(0);

  await danger.getByRole("link", { name: "Delete my account" }).click();
  await confirm.getByLabel("Type DELETE to confirm").fill("delete");
  await confirm.getByRole("button", { name: "Delete account" }).click();
  await expect(confirm.getByRole("alert")).toContainText("Type DELETE in capital letters");
  await expect(student.getByRole("heading", { name: "My account", level: 1 })).toBeVisible();

  await confirm.getByLabel("Type DELETE to confirm").fill("DELETE");
  await confirm.getByRole("button", { name: "Delete account" }).click();
  await expect(student).toHaveURL(/\/login/);
  await expect(student.locator("main").getByRole("status")).toContainText("Your account is deleted.");

  // the account is gone: neither password signs in any more
  await student.getByLabel("Email").fill(email);
  await student.getByLabel("Password").fill("chlorophyll-77");
  await student.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(student.locator("main").getByRole("alert")).toBeVisible();
  await expect(student).toHaveURL(/\/login/);
});

for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
  test(`MyAccount lays out its cards without sideways scrolling at ${viewport.width}px`, async ({ browser }) => {
    const student = await as(browser, "Student", "/account", viewport);
    await expect(student.getByRole("heading", { name: "My account", level: 1 })).toBeVisible();
    for (const name of ["Profile", "Language", "Privacy", "Your data", "Delete account"]) await expect(student.getByRole("region", { name })).toBeVisible();
    const overflow = await student.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const font = await student.getByRole("heading", { name: "My account", level: 1 }).evaluate((el) => getComputedStyle(el).fontFamily);
    expect(font).toMatch(/Outfit/);
  });
}
