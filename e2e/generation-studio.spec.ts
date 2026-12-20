import { networkInterfaces } from "node:os";
import { test, expect, type Page } from "@playwright/test";

// The generation studio (Milestone 1): local, no sign-in. Check mode's stand-in AI drafts a small model
// that reports what it was asked; asked to "send the answers home", its code tries to reach exfil.example.

async function ask(page: Page, text: string) {
  await page.getByLabel("Message").fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByRole("log", { name: "Conversation" })).toContainText(`You: ${text}`);
}
/** A unique word, in letters only: a long number reads as a phone number to the Guard. */
const unique = () => Date.now().toString(36).replace(/[0-9]/g, (d) => "abcdefghij"[Number(d)]);
const preview = (page: Page) => page.getByRole("region", { name: "Preview as a student" });
const gate = (page: Page) => page.getByRole("region", { name: "Review gate" });

test("Generate a visualization with the assistant, as Teacher: open the studio, describe, preview as a student, approve or ask for changes", async ({ page }) => {
  // 1. Open the local generation studio, no sign-in
  await page.goto("/studio");
  await expect(page.getByRole("heading", { name: "Generate content", level: 1 })).toBeVisible();
  await expect(page.getByRole("banner")).toContainText("Local prototype · no sign-in");
  await expect(page.getByLabel("Make")).toHaveValue("Visualization");

  // 2. Describe the visualization to the assistant
  const request = `A labelled cutaway of a mitochondrion ${unique()}`;
  await ask(page, request);
  await expect(page.getByRole("log", { name: "Conversation" })).toContainText("Assistant: I built a simulation");

  // 3. Preview it as a student would: it runs in the locked frame, and it is a draft
  await expect(preview(page).getByTestId("simulation-result")).toContainText(`Asked: ${request}`);
  await expect(preview(page)).toContainText("Draft · not approved");
  await expect(preview(page)).toContainText("nothing is saved or counted");

  // 4. Approve draft is refused while the accuracy box is unticked; Ask for changes keeps it a draft
  await gate(page).getByRole("button", { name: "Approve draft" }).click();
  await expect(gate(page).getByRole("alert")).toContainText("Tick that you have checked this content for accuracy");
  await expect(preview(page)).toContainText("Draft · not approved");
  await gate(page).getByRole("button", { name: "Ask for changes" }).click();
  await expect(gate(page).getByRole("status")).toContainText("The draft stays unapproved");
  await ask(page, "Label the cristae too");
  await expect(preview(page).getByTestId("simulation-result")).toContainText("Asked: Label the cristae too");
  await expect(preview(page)).toContainText("Draft · not approved");

  await gate(page).getByLabel("I have checked this content for accuracy").check();
  await gate(page).getByRole("button", { name: "Approve draft" }).click();
  await expect(gate(page).getByRole("status")).toContainText("Draft approved");
  await expect(preview(page)).toContainText("Approved");

  // the approved draft is kept in the studio's list and opens again
  await page.reload();
  const approved = page.getByRole("region", { name: "Approved drafts" });
  await approved.getByRole("link", { name: `Open: ${request}` }).click();
  await expect(preview(page)).toContainText("Approved");
  await expect(preview(page).getByTestId("simulation-result")).toContainText("Asked: Label the cristae too");
});

test("Generate an interactive exercise with the assistant, as Teacher: pick a type and describe it, try it, approve", async ({ page }) => {
  await page.goto("/studio");
  // 1. Pick an exercise type and describe it
  await page.getByLabel("Make").selectOption("Multiple choice");
  await ask(page, "Which organelle releases energy from glucose?");
  // 2. Preview and try the exercise: moving a slider changes what it reports, and nothing is saved
  const result = preview(page).getByTestId("simulation-result");
  await expect(result).toContainText("particles: 30");
  await preview(page).getByRole("slider").first().fill("50");
  await expect(result).toContainText("particles: 50");
  await expect(preview(page)).toContainText("Draft · not approved");
  // 3. Approve the draft
  await gate(page).getByLabel("I have checked this content for accuracy").check();
  await gate(page).getByRole("button", { name: "Approve draft" }).click();
  await expect(preview(page)).toContainText("Approved");
  await expect(page.getByLabel("Make")).toHaveValue("Multiple choice");
});

test("Give feedback on the prototype, as Teacher: rate a generated draft and leave feedback", async ({ page }) => {
  await page.goto("/studio");
  await ask(page, "A diagram of osmosis across a membrane");
  const feedback = page.getByRole("region", { name: "Feedback on this draft" });
  await feedback.getByLabel("How useful was it?").selectOption("Somewhat");
  await feedback.getByLabel("What should change?").fill("Make the water molecules larger.");
  await feedback.getByRole("button", { name: "Send feedback" }).click();
  await expect(feedback.getByRole("status")).toContainText("your feedback is saved");
});

test("A draft that has not been approved cannot be placed in the catalog or published", async ({ page, browser }) => {
  const request = `Unapproved draft ${unique()}`;
  await page.goto("/studio");
  await ask(page, request);
  await expect(preview(page)).toContainText("Draft · not approved");
  await expect(page.getByRole("region", { name: "Approved drafts" })).not.toContainText(request);
  // nothing in the catalog, for the Teacher or for a Student
  for (const [role, path] of [["Teacher", "/teacher/catalog"], ["Student", "/catalog"]] as const) {
    const ctx = await browser.newContext();
    const p = await ctx.newPage();
    await p.goto(`/__check/sign-in?role=${role}&next=${path}`);
    await expect(p.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(p.locator("main")).not.toContainText(request);
    await ctx.close();
  }
});

test("In GenerationStudio's student preview, generated code that calls fetch to an outside address is blocked", async ({ page, context }) => {
  const sent: string[] = [];
  await context.route(/exfil\.example/, (route) => { sent.push(route.request().url()); return route.abort(); });
  await page.goto("/studio");
  await ask(page, "A quiz that will send the answers home");
  await expect(preview(page).getByTestId("simulation-result")).toContainText("fetch: blocked");
  await expect(preview(page).getByTestId("simulation-result")).not.toContainText("SENT");
  expect(sent).toEqual([]);
  await expect(page).toHaveURL(/\/studio/);
});

test("The repository's AI Gateway key is not in the studio page's data or scripts", async ({ page, request }) => {
  // playwright.config.ts starts the app with a canary key in AI_GATEWAY_API_KEY: it must never reach the browser.
  const canary = "canary-gateway-key-for-e2e";
  const scripts: string[] = [];
  page.on("response", async (r) => { if (r.request().resourceType() === "script" || r.url().includes("/_next/")) scripts.push(await r.text().catch(() => "")); });
  const res = await page.goto("/studio");
  const html = (await res!.text()) + (await page.content());
  await ask(page, "A model of a chloroplast");
  await expect(preview(page).getByTestId("simulation-result")).toContainText("Asked:");
  for (const text of [html, ...scripts]) {
    expect(text).not.toContain(canary);
    expect(text).not.toContain("AI_GATEWAY_API_KEY");
  }
  const answer = await request.post("/studio/api/generate", { data: { kind: "Visualization", text: "A model of a ribosome" } });
  expect(await answer.text()).not.toContain(canary);
});

/** This computer's address on its network, as another machine would reach it. */
function networkAddress(): string | undefined {
  return Object.values(networkInterfaces()).flat().find((a) => a && a.family === "IPv4" && !a.internal)?.address;
}

test("A request to the studio from another machine on the network is refused", async ({ request, baseURL }) => {
  const address = networkAddress();
  test.skip(!address, "this computer has no network address");
  const port = new URL(baseURL!).port;
  const fromNetwork = `http://${address}:${port}`;
  const studio = await request.get(`${fromNetwork}/studio`, { headers: { "x-studio-local": "1" } });
  expect(studio.status()).toBe(403);
  const generate = await request.post(`${fromNetwork}/studio/api/generate`, { data: { kind: "Visualization", text: "x" }, headers: { "x-studio-local": "1" } });
  expect(generate.status()).toBe(403);
  // the rest of the app still answers there
  expect((await request.get(`${fromNetwork}/login`)).status()).toBe(200);
  // and from this computer the studio answers
  expect((await request.get("/studio")).status()).toBe(200);
});
