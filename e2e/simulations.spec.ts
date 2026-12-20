import { test, expect, type Browser, type Page } from "@playwright/test";

// Check mode seeds published Simulation Exercises in Cell Biology > Membranes (ids come after the label-the-diagram one).
const CELL = "/catalog/00000000-0000-4000-8000-000000000004";

async function student(browser: Browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`/__check/sign-in?role=Student&next=${CELL}`);
  return { context, page };
}

/** Student: opens a Simulation Exercise from SubjectDetail (its Membranes Module) by its title. */
async function open(page: Page, title: string) {
  const membranes = page.locator("details", { hasText: "Membranes" });
  await membranes.locator("summary").click();
  await membranes.getByRole("link", { name: new RegExp(title) }).click();
  await expect(page.getByRole("heading", { name: `Exercise: ${title}`, level: 1 })).toBeVisible();
}

test("A Student runs a Simulation in a frame with no origin of its own, changes only its sliders, and the questions give the Score", async ({ browser }) => {
  const { page } = await student(browser);
  await open(page, "Trace the transport path");
  const frameEl = page.locator("iframe[title='Simulation']");
  await expect(frameEl).toHaveAttribute("sandbox", "allow-scripts"); // no allow-same-origin: an origin of its own
  // the simulation runs: it reports back to the page
  const result = page.getByTestId("simulation-result");
  await expect(result).toContainText("Particles: 60");
  // the only things to change are the Teacher's adjustable settings
  const slider = page.getByRole("slider");
  await expect(page.getByRole("slider")).toHaveCount(1);
  await slider.fill("100");
  await expect(result).toContainText("Particles: 100");
  // the questions beside it give the Score
  await page.getByRole("group", { name: /Question 1/ }).getByLabel("True", { exact: true }).check();
  await page.getByRole("group", { name: /Question 2/ }).getByLabel("Random movement").check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByRole("region", { name: "Your result" })).toContainText("Score: 100%");
  // the answer key and the code are not in what the page shows beside the result
  await expect(page.getByRole("region", { name: "Your result" })).not.toContainText("Sunlight is");
});

test("Simulation code that calls fetch to an outside address is blocked, and so is every other way out", async ({ browser }) => {
  const { context, page } = await student(browser);
  const sent: string[] = [];
  await context.route(/exfil\.example/, (route) => { sent.push(route.request().url()); return route.abort(); });
  await open(page, "Simulation that tries to leak");
  const result = page.getByTestId("simulation-result");
  await expect(result).toContainText("fetch: blocked");
  await expect(result).toContainText("xhr: blocked");
  await expect(result).toContainText("websocket: blocked");
  await expect(result).toContainText("import: blocked");
  await expect(result).not.toContainText("SENT");
  // no request to the outside address was ever made, and the page was not taken over
  expect(sent).toEqual([]);
  await expect(page).toHaveURL(/\/exercises\//);
});

test("Simulation code cannot read the app's cookie or the parent page", async ({ browser }) => {
  const { context, page } = await student(browser);
  // a cookie a script could read, next to the signed-in session
  await context.addCookies([{ name: "probe", value: "secret-value", url: page.url() }]);
  await open(page, "Simulation that tries to leak");
  const result = page.getByTestId("simulation-result");
  await expect(result).toContainText("cookie: no access");
  await expect(result).toContainText("parent: no access");
  await expect(result).toContainText("storage: no access");
  await expect(result).toContainText("origin: null"); // no origin of its own
  await expect(result).not.toContainText("secret-value");
  await expect(result).not.toContainText("READ");
  expect(await page.evaluate(() => document.cookie)).toContain("probe=secret-value"); // the page itself can see it
});

test("A Simulation that freezes is stopped, the Exercise says it could not load, and the rest of the page keeps working", async ({ browser }) => {
  const { page } = await student(browser);
  await open(page, "Simulation that freezes");
  await expect(page.getByRole("alert").filter({ hasText: "The simulation could not load" })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("iframe[title='Simulation']")).toHaveCount(0);
  // the rest of the page works: answer the question and get the Score
  await page.getByRole("group", { name: /Question 1/ }).getByLabel("True", { exact: true }).check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByRole("region", { name: "Your result" })).toContainText("Score: 100%");
});

test("Exercise with a Simulation fits a phone, in the design's colours and font", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const page = await context.newPage();
  await page.goto(`/__check/sign-in?role=Student&next=${CELL}`);
  await open(page, "Trace the transport path");
  await expect(page.getByTestId("simulation-result")).toContainText("Particles");
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(fits).toBe(true);
  const frame = (await page.locator("iframe[title='Simulation']").boundingBox())!;
  expect(frame.width).toBeLessThanOrEqual(375);
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain("Outfit");
});

test("A Simulation keeps running when the Student leaves the tab for a while and comes back", async ({ browser }) => {
  const { page } = await student(browser);
  await page.clock.install(); // the page's and the frame's timers; the Simulation's worker keeps real time
  await open(page, "Trace the transport path");
  const result = page.getByTestId("simulation-result");
  await expect(result).toContainText("Particles: 60");
  const inside = (await (await page.locator("iframe[title='Simulation']").elementHandle())!.contentFrame())!;
  const shown = (hidden: boolean) => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (hidden ? "hidden" : "visible") });
    document.dispatchEvent(new Event("visibilitychange"));
  };
  // The Student leaves the tab: the page and its frame are hidden, and their timers are throttled to
  // one wake-up a minute, each with nothing heard from the frame since the last.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
  await inside.evaluate(shown, true);
  await page.evaluate(shown, true);
  for (let minute = 0; minute < 3; minute++) await page.clock.fastForward(60_000);
  // ...and comes back most of a minute after the last wake-up: the page and the frame wake at once,
  // before the frame has said anything.
  await page.clock.setSystemTime((await page.evaluate(() => Date.now())) + 50_000);
  await page.evaluate(shown, false);
  await inside.evaluate(shown, false);
  await page.clock.runFor(1_000);
  await expect(page.locator("iframe[title='Simulation']")).toHaveCount(1);
  await page.clock.resume();
  await page.waitForTimeout(3_000); // longer than a stall: the frame is still answering
  await expect(page.getByRole("alert").filter({ hasText: "The simulation could not load" })).toHaveCount(0);
  await page.getByRole("slider").fill("100");
  await expect(result).toContainText("Particles: 100");
});
