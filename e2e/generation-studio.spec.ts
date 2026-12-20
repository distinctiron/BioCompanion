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
  const plan = page.getByRole("region", { name: "Implementation plan" });
  await expect(plan.getByRole("listitem").filter({ hasText: "Epic 1: Local-first teacher generation module" })).toContainText("Milestone 1");
  await expect(plan.getByRole("listitem").filter({ hasText: "Epic 2+: Catalog, classes, student app, assistant, trends" })).toContainText("Depends on Epic 1");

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
  const question = "Which organelle releases energy from glucose?";
  await ask(page, question);
  // 2. Preview and try the exercise as a student would: pick a choice and check it; nothing is saved
  const choices = preview(page).getByRole("group", { name: question });
  await expect(choices.getByRole("radio")).toHaveCount(3);
  await expect(preview(page).getByRole("slider")).toHaveCount(0);
  await preview(page).getByRole("button", { name: "Check answer" }).click();
  await expect(preview(page).getByRole("alert")).toContainText("Choose an answer first");
  await choices.getByLabel("Ribosome").check();
  await preview(page).getByRole("button", { name: "Check answer" }).click();
  const result = preview(page).getByRole("region", { name: "Your result" });
  await expect(result).toContainText("Score: 0%");
  await choices.getByLabel("Mitochondrion").check();
  await preview(page).getByRole("button", { name: "Check answer" }).click();
  await expect(result).toContainText("Score: 100%");
  await expect(preview(page)).toContainText("Draft · not approved");
  // 3. Approve the draft
  await gate(page).getByLabel("I have checked this content for accuracy").check();
  await gate(page).getByRole("button", { name: "Approve draft" }).click();
  await expect(preview(page)).toContainText("Approved");
  await expect(page.getByLabel("Make")).toHaveValue("Multiple choice");
  await expect(page.getByLabel("Make")).toBeDisabled();

  // New draft starts the next one: Make is open again and the preview is empty
  await page.getByRole("button", { name: "New draft" }).click();
  await expect(page.getByLabel("Make")).toBeEnabled();
  await expect(preview(page)).toContainText("Nothing generated yet");
  await expect(page.getByRole("log", { name: "Conversation" })).not.toContainText(question);
  await page.getByLabel("Make").selectOption("Ordering");
  await ask(page, "Order the stages of cellular respiration");
  await expect(preview(page).getByRole("combobox")).toHaveCount(3);
  for (const [step, place] of [["Glycolysis", "1"], ["Krebs cycle", "2"], ["Electron transport chain", "3"]]) {
    await preview(page).getByRole("combobox", { name: `Place of ${step}` }).selectOption(place);
  }
  await preview(page).getByRole("button", { name: "Check answer" }).click();
  await expect(result).toContainText("Score: 100%");
});

test("Each exercise type the studio makes is tried in its own form: text to type, labels to place", async ({ page }) => {
  await page.goto("/studio");
  // A Short answer: the student types it, and it is marked against the draft's model answer
  await page.getByLabel("Make").selectOption("Short answer");
  await ask(page, "Why do cells need mitochondria?");
  await preview(page).getByLabel("Your answer").fill("Mitochondria release energy from glucose");
  await preview(page).getByRole("button", { name: "Check answer" }).click();
  const result = preview(page).getByRole("region", { name: "Your result" });
  await expect(result).toContainText("Score: 100%");
  await expect(result).toContainText("Right");

  // A Label the diagram: its picture runs in the locked frame, and the labels are placed on it (here with the keyboard)
  await page.getByRole("button", { name: "New draft" }).click();
  await page.getByLabel("Make").selectOption("Label the diagram");
  await ask(page, "Label the parts of an animal cell");
  await expect(preview(page).locator(".spot-board iframe")).toBeVisible();
  // "Nucleus" belongs at (0.3, 0.5), "Mitochondrion" at (0.68, 0.5); a label placed by keyboard starts in the middle
  await preview(page).getByRole("button", { name: /^Nucleus:/ }).press("Enter");
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Shift+ArrowLeft");
  await preview(page).getByRole("button", { name: /^Mitochondrion: not placed/ }).press("Enter");
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  await preview(page).getByRole("button", { name: "Check answer" }).click();
  await expect(result).toContainText("Score: 100%");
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

test("The deployed app returns 404 for GenerationStudio", async ({ request }) => {
  // playwright.config.ts starts a second server, as on Vercel (VERCEL=1), on the next port.
  const deployed = `http://localhost:${Number(process.env.PORT || 3000) + 1}`;
  expect((await request.get(`${deployed}/studio`)).status()).toBe(404);
  expect((await request.post(`${deployed}/studio/api/generate`, { data: { kind: "Visualization", text: "A model of a ribosome" } })).status()).toBe(404);
  expect((await request.post(`${deployed}/studio/api/mark`, { data: { draftId: "x", answer: "y" } })).status()).toBe(404);
  expect((await request.post(`${deployed}/studio/api/approve`, { data: { draftId: "x", checked: true } })).status()).toBe(404);
  // the rest of the deployed app answers
  expect((await request.get(`${deployed}/login`)).status()).toBe(200);
});
