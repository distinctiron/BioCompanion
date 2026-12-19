import { test, expect, type Browser, type Page } from "@playwright/test";

/** Each visitor comes from an address of their own, as people in different places would. */
let addresses = 0;
async function visitor(browser: Browser, address = `203.0.113.${++addresses}`): Promise<Page> {
  const context = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": address } });
  return context.newPage();
}

/** As the Teacher: joining open with no closing date, and the Invite link of the current code. */
async function openJoiningAndGetInviteLink(page: Page): Promise<string> {
  await page.goto("/__check/sign-in?role=Teacher&next=/teacher/class");
  await page.getByLabel("Joining closes").fill("");
  await page.getByLabel("Close joining now").uncheck();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
  await page.goto("/teacher/class/invite");
  return page.getByRole("textbox", { name: "Link", exact: true }).inputValue();
}

async function setJoining(page: Page, opts: { closesOn?: string; closed?: boolean }) {
  await page.goto("/teacher/class");
  await page.getByLabel("Joining closes").fill(opts.closesOn ?? "");
  if (opts.closed) await page.getByLabel("Close joining now").check();
  else await page.getByLabel("Close joining now").uncheck();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
}

let n = 0;
const newEmail = () => `student${Date.now()}-${++n}@school.example`;

async function signUp(student: Page, email: string, password = "photosynthesis-42") {
  await student.getByLabel("First name").fill("Maya");
  await student.getByLabel("Last name").fill("Patel");
  await student.getByLabel("School email").fill(email);
  await student.getByLabel("Password", { exact: true }).fill(password);
  await student.getByLabel("Confirm password").fill(password);
  await student.getByLabel("I agree to the class rules and privacy notice").check();
  await student.getByRole("button", { name: "Create account and join class" }).click();
}

test("Join the class, as Student", async ({ page, browser }) => {
  const link = await openJoiningAndGetInviteLink(page);
  const code = link.split("/join/")[1];
  const student = await visitor(browser);

  // 1. Open the invite or enter the join code (JoinClass)
  await student.goto(link);
  await expect(student.getByRole("heading", { name: "Join your biology class" })).toBeVisible();
  await expect(student.getByLabel("Class code")).toHaveValue(code);
  await expect(student.locator("main").getByRole("status")).toContainText("Code accepted");
  await expect(student.locator("main").getByRole("status")).toContainText("Biology 2.g · 2.g");
  await expect(student.getByText("Open sign-up is not available.")).toBeVisible();
  await expect(student.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  // typing the code works too
  await student.goto("/join");
  await expect(student.getByLabel("Class code")).toHaveValue("");
  await student.getByLabel("Class code").fill(code.toLowerCase());
  await expect(student.locator("main").getByRole("status")).toContainText("Code accepted");
  await student.getByRole("link", { name: "Continue" }).click();

  // 2. Create an account (SignUp)
  await expect(student.getByRole("heading", { name: "Create your student account" })).toBeVisible();
  await expect(student.getByText("You're joining Biology 2.g · 2.g with Mette Lund")).toBeVisible();
  await expect(student.getByText(`Class code ${code}`)).toBeVisible();
  await expect(student.getByText("Your teacher sees the questions you ask, without your name.")).toBeVisible();
  await expect(student.getByText("Your scores count only inside class-wide figures, without your name.")).toBeVisible();
  await expect(student.getByText("Only you see your own scores.")).toBeVisible();
  await expect(student.getByText(/teacher access|teacher account|Continue as teacher/i)).toHaveCount(0);
  await signUp(student, newEmail());

  // 3. Arrive at the course catalog (Catalog), signed in, with no email to confirm first
  await expect(student).toHaveURL(/\/catalog$/);
  await expect(student.getByRole("heading", { name: "Subjects" })).toBeVisible();
  await expect(student.getByText("Cell Biology")).toBeVisible();
});

test("a wrong code gives a clear message under the field", async ({ browser }) => {
  const student = await visitor(browser);
  await student.goto("/join");
  await student.getByLabel("Class code").fill("ZZZZ-ZZZZ");
  await expect(student.locator("main").getByRole("alert")).toContainText("This class code is not right");
  await expect(student.getByRole("link", { name: "Continue" })).toHaveCount(0);
});

test("a code of the wrong length shows the wrong-code message on blur, without being checked", async ({ browser }) => {
  const student = await visitor(browser);
  await student.goto("/join");
  let checks = 0;
  await student.route("**/api/join/check", (route) => {
    checks++;
    return route.continue();
  });
  await student.getByLabel("Class code").fill("BIO-7K4Q");
  await student.getByLabel("Class code").blur();
  await expect(student.locator("main").getByRole("alert")).toContainText("This class code is not right");
  await expect(student.getByRole("link", { name: "Continue" })).toHaveCount(0);
  expect(checks).toBe(0);
});

test("joining after the closing date, or once joining is closed, is refused", async ({ page, browser }) => {
  const link = await openJoiningAndGetInviteLink(page);
  await setJoining(page, { closesOn: "2020-01-31" });
  const student = await visitor(browser);
  await student.goto(link);
  await expect(student.locator("main").getByRole("alert")).toContainText("Joining this class is closed");
  await setJoining(page, { closesOn: "2099-01-31", closed: true });
  await student.goto(link);
  await expect(student.locator("main").getByRole("alert")).toContainText("Joining this class is closed");
  // SignUp refuses too, even when opened straight away
  await student.goto(`/sign-up?code=${link.split("/join/")[1]}`);
  await expect(student.locator("main").getByRole("alert")).toContainText("Joining this class is closed");
  await expect(student.getByRole("button", { name: "Create account and join class" })).toHaveCount(0);
  await setJoining(page, {});
});

test("threat: the 21st wrong class code from one address in an hour is refused", async ({ page, browser }) => {
  const link = await openJoiningAndGetInviteLink(page);
  const attacker = await visitor(browser, "198.51.100.66");
  await attacker.goto("/join");
  for (let i = 1; i <= 20; i++) {
    await attacker.getByLabel("Class code").fill(`WRONG${"ABCDEFGHJKMNPQRSTUVWXYZ"[i]}AA`);
    await expect(attacker.locator("main").getByRole("alert")).toContainText("This class code is not right");
    await attacker.getByLabel("Class code").fill("");
  }
  await attacker.getByLabel("Class code").fill("WRONGXYZ");
  await expect(attacker.locator("main").getByRole("alert")).toContainText("Too many wrong codes");
  // even the right code is refused from that address now, so guessing cannot get in
  await attacker.goto(link);
  await expect(attacker.locator("main").getByRole("alert")).toContainText("Too many wrong codes");
  // someone at another address can still join
  const other = await visitor(browser);
  await other.goto(link);
  await expect(other.locator("main").getByRole("status")).toContainText("Code accepted");
});

test("threat: after the code is reset, the old invite link shows that the code is no longer valid", async ({ page, browser }) => {
  const oldLink = await openJoiningAndGetInviteLink(page);
  await page.getByRole("button", { name: "New code" }).click();
  await expect(page.getByRole("textbox", { name: "Link", exact: true })).not.toHaveValue(oldLink);
  const student = await visitor(browser);
  await student.goto(oldLink);
  await expect(student.locator("main").getByRole("alert")).toContainText("This class code is no longer valid");
  await expect(student.getByRole("link", { name: "Continue" })).toHaveCount(0);
  await student.goto(`/sign-up?code=${oldLink.split("/join/")[1]}`);
  await expect(student.locator("main").getByRole("alert")).toContainText("This class code is no longer valid");
});

test("a Student signs in on Login with email and password; Login links to joining a class but offers no teacher access", async ({ page, browser }) => {
  const link = await openJoiningAndGetInviteLink(page);
  const student = await visitor(browser);
  const email = newEmail();
  await student.goto(link);
  await student.getByRole("link", { name: "Continue" }).click();
  await signUp(student, email);
  await expect(student).toHaveURL(/\/catalog$/);
  await student.goto("/sign-out");

  await expect(student.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await expect(student.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/join");
  await expect(student.getByText("Continue as teacher")).toHaveCount(0);
  await student.getByLabel("Email").fill(email);
  await student.getByLabel("Password").fill("not-my-password");
  await student.getByRole("button", { name: "Sign in" }).click();
  await expect(student.locator("form").getByRole("alert")).toContainText("do not match an account");
  await student.getByLabel("Password").fill("photosynthesis-42");
  await student.getByRole("button", { name: "Sign in" }).click();
  await expect(student).toHaveURL(/\/catalog$/);
  await expect(student.getByRole("heading", { name: "Subjects" })).toBeVisible();
});

test("Login emails a password reset link", async ({ browser }) => {
  const student = await visitor(browser);
  await student.goto("/login");
  await student.getByRole("button", { name: "Forgot password?" }).click();
  await expect(student.locator("form").getByRole("alert")).toContainText("Type your email first");
  await student.getByLabel("Email").fill("ana@biology.example");
  await student.getByRole("button", { name: "Forgot password?" }).click();
  await expect(student.locator("main").getByRole("status")).toContainText("If an account uses this email, a link to reset the password is on its way.");
});

for (const [name, width] of [["desktop", 1280], ["phone", 375]] as const) {
  test(`JoinClass, SignUp and Login fit a ${name} screen`, async ({ page, browser }) => {
    const link = await openJoiningAndGetInviteLink(page);
    const student = await visitor(browser);
    await student.setViewportSize({ width, height: 800 });
    for (const path of [link, `/sign-up?code=${link.split("/join/")[1]}`, "/login"]) {
      await student.goto(path);
      const scroll = await student.evaluate(() => document.documentElement.scrollWidth);
      expect(scroll).toBeLessThanOrEqual(width);
      const font = await student.evaluate(() => getComputedStyle(document.querySelector("h1")!).fontFamily);
      expect(font).toContain("Outfit");
    }
  });
}
