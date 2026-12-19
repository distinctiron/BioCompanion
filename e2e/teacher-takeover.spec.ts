import { generateKeyPairSync, randomBytes } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";

/**
 * The threat "Taking over the one teacher account, which controls everything students see,
 * through a phished sign-in, a stolen recovery link or a lost device", through the pages.
 * Passkey devices are Chromium's virtual authenticators; mail is read in the check inbox.
 */
const TEACHER_EMAIL = "teacher@biology.example";

/** A passkey device on this page (fingerprint or face already given). */
async function device(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
  return {
    /** A passkey made outside the app (an attacker's own), stored on this device for the app's site. */
    async holdUnregisteredPasskey() {
      const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
      await cdp.send("WebAuthn.addCredential", {
        authenticatorId,
        credential: {
          credentialId: randomBytes(16).toString("base64"),
          isResidentCredential: true,
          rpId: "localhost",
          userHandle: Buffer.from("someone").toString("base64"),
          privateKey: privateKey.export({ format: "der", type: "pkcs8" }).toString("base64"),
          signCount: 0,
        },
      });
    },
    /** The passkeys on this device, to put on another one later (the same device, found again). */
    async passkeys(): Promise<unknown[]> {
      return (await cdp.send("WebAuthn.getCredentials", { authenticatorId })).credentials;
    },
    async hold(passkeys: unknown[]) {
      for (const credential of passkeys) await cdp.send("WebAuthn.addCredential", { authenticatorId, credential: credential as never });
    },
    async putAway() {
      await cdp.send("WebAuthn.removeVirtualAuthenticator", { authenticatorId });
    },
  };
}

/** Opens the check inbox and returns the newest email whose subject matches. */
async function newestEmail(page: Page, subject: RegExp) {
  await page.goto("/__check/mail");
  const email = page.getByRole("article").filter({ has: page.getByRole("heading", { name: subject }) }).first();
  await expect(email).toBeVisible();
  return email;
}

async function linkIn(page: Page, subject: RegExp): Promise<string> {
  return (await (await newestEmail(page, subject)).getByRole("link").first().getAttribute("href"))!;
}

async function signInWithPasskey(page: Page) {
  await page.goto("/login");
  await page.getByRole("button", { name: "Sign in with a passkey" }).click();
}

test("the teacher account cannot be reached with any password", async ({ page }) => {
  for (const password of ["password", "Teacher123!", "' OR '1'='1", ""]) {
    await page.goto("/login");
    await page.getByLabel("Email").fill(TEACHER_EMAIL);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.locator("form").getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  }
  await page.goto("/teacher/catalog");
  await expect(page).toHaveURL(/\/login$/);
});

test("a sign-in attempt without a registered passkey does not reach CatalogEditor", async ({ page }) => {
  await page.goto("/login");
  const empty = await device(page);
  await signInWithPasskey(page);
  await expect(page.getByRole("alert").filter({ hasText: "not signed in" })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  await empty.putAway();

  const attackers = await device(page);
  await attackers.holdUnregisteredPasskey();
  await signInWithPasskey(page);
  await expect(page.getByRole("alert").filter({ hasText: "not signed in" })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/teacher/catalog");
  await expect(page).toHaveURL(/\/login$/);
});

test("a recovery link works once, fails the second time and fails after 30 minutes", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Lost your device?" }).click();
  await page.getByRole("button", { name: "Email me a recovery link" }).click();
  await expect(page.getByRole("status")).toContainText("recovery link");
  const link = await linkIn(page, /recovery link/i);

  // It works once: it lets a new passkey be registered, and signs nobody in.
  await page.goto(link);
  const phone = await device(page);
  await page.getByLabel("Name this passkey").fill("New phone");
  await page.getByRole("button", { name: "Register a passkey" }).click();
  await expect(page.getByRole("status")).toContainText("Passkey registered");
  await expect(page.getByText("Add a second passkey on another device")).toBeVisible();
  await page.goto("/teacher/catalog");
  await expect(page).toHaveURL(/\/login$/);

  // It fails the second time.
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "This link no longer works" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Register a passkey" })).toHaveCount(0);

  // The new passkey signs in.
  await signInWithPasskey(page);
  await expect(page).toHaveURL(/\/teacher\/catalog$/);
  await page.getByRole("button", { name: "Sign out" }).click();
  await phone.putAway();

  // A fresh link fails after 30 minutes.
  await page.goto("/login");
  await page.getByRole("button", { name: "Lost your device?" }).click();
  await page.getByRole("button", { name: "Email me a recovery link" }).click();
  await expect(page.getByRole("status")).toContainText("recovery link");
  const later = await linkIn(page, /recovery link/i);
  expect(later).not.toBe(link);
  await page.goto("/__check/clock?minutes=31");
  await page.goto(later);
  await expect(page.getByRole("heading", { name: "This link no longer works" })).toBeVisible();
});

test("registering a new passkey sends an email to the teacher's address", async ({ page }) => {
  await page.goto("/__check/sign-in?role=Teacher");
  await page.getByRole("navigation", { name: "Menu" }).getByRole("link", { name: "Passkeys" }).click();
  await expect(page.getByRole("heading", { name: "Passkeys", exact: true })).toBeVisible();
  await device(page);
  await page.getByLabel("Name this passkey").fill("Office laptop");
  await page.getByRole("button", { name: "Add a passkey" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Office laptop" })).toBeVisible();

  const email = await newestEmail(page, /passkey was added/i);
  await expect(email).toContainText(`To: ${TEACHER_EMAIL}`);
  await expect(email).toContainText("Office laptop");
});

test("after a passkey is removed, it can no longer sign in", async ({ page, browser }) => {
  await page.goto("/__check/sign-in?role=Teacher&next=/teacher/passkeys");
  const tablet = await device(page);
  await page.getByLabel("Name this passkey").fill("Lost tablet");
  await page.getByRole("button", { name: "Add a passkey" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Lost tablet" })).toBeVisible();
  const tabletKeys = await tablet.passkeys();
  await tablet.putAway();
  const spare = await device(page);
  await page.getByLabel("Name this passkey").fill("Spare key");
  await page.getByRole("button", { name: "Add a passkey" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Spare key" })).toBeVisible();
  const spareKeys = await spare.passkeys();
  await spare.putAway();
  await page.getByRole("button", { name: "Sign out" }).click();

  // Whoever found the lost tablet signs in with it.
  const thief = await browser.newPage({ baseURL: test.info().project.use.baseURL });
  const found = await device(thief);
  await found.hold(tabletKeys);
  await signInWithPasskey(thief);
  await expect(thief).toHaveURL(/\/teacher\/catalog$/);

  // The Teacher signs in with the spare key and removes the tablet's passkey.
  const own = await device(page);
  await own.hold(spareKeys);
  await signInWithPasskey(page);
  await expect(page).toHaveURL(/\/teacher\/catalog$/);
  await page.getByRole("navigation", { name: "Menu" }).getByRole("link", { name: "Passkeys" }).click();
  await page.getByRole("listitem").filter({ hasText: "Lost tablet" }).getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Lost tablet" })).toHaveCount(0);
  await expect(page.getByRole("listitem").filter({ hasText: "Spare key" })).toBeVisible();
  const notice = await newestEmail(page, /passkey was removed/i);
  await expect(notice).toContainText(`To: ${TEACHER_EMAIL}`);
  await expect(notice).toContainText("Lost tablet");

  // The tablet's session has ended, and its passkey no longer signs in.
  await thief.goto("/teacher/catalog");
  await expect(thief).toHaveURL(/\/login$/);
  await signInWithPasskey(thief);
  await expect(thief.getByRole("alert").filter({ hasText: "not signed in" })).toBeVisible();
  await thief.goto("/teacher/catalog");
  await expect(thief).toHaveURL(/\/login$/);
  await thief.close();
});

test("on first start the Teacher is emailed a link to register the first passkey, and urged to add a second", async ({ page }) => {
  await page.goto("/login");
  const setup = await newestEmail(page, /set up your passkey/i);
  await expect(setup).toContainText(`To: ${TEACHER_EMAIL}`);
  await page.goto((await setup.getByRole("link").first().getAttribute("href"))!);
  await expect(page.getByRole("heading", { name: "Register a new passkey" })).toBeVisible();
  const first = await device(page);
  await page.getByRole("button", { name: "Register a passkey" }).click();
  await expect(page.getByRole("status")).toContainText("Passkey registered");
  await expect(page.getByText("Add a second passkey on another device")).toBeVisible();
  await page.getByRole("link", { name: "Go to sign in" }).click();
  await page.getByRole("button", { name: "Sign in with a passkey" }).click();
  await expect(page).toHaveURL(/\/teacher\/catalog$/);
  await first.putAway();
});

test("Login offers the Teacher a passkey and no password path of its own, at phone width too", async ({ page }) => {
  for (const size of [{ width: 1280, height: 800 }, { width: 375, height: 740 }]) {
    await page.setViewportSize(size);
    await page.goto("/login");
    await expect(page.getByRole("button", { name: "Sign in with a passkey" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Lost your device?" })).toBeVisible();
    await expect(page.getByText("Continue as teacher")).toHaveCount(0);
    await expect(page.getByText("Create an account")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
  }
});
