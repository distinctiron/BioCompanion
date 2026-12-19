import { test, expect, type Browser, type Page } from "@playwright/test";

type CheckAi = { mainModelPrompts: { system: string; messages: { role: string; content: string }[] }[]; guardBlockCounts: Record<string, number>; logLines: string[] };

async function as(browser: Browser, role: string, next = "/catalog") {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`/__check/sign-in?role=${role}&next=${next}`);
  return page;
}
const checkAi = async (page: Page): Promise<CheckAi> => (await page.request.get("/__check/ai")).json();
const promptsAbout = (state: CheckAi, text: string) => state.mainModelPrompts.filter((p) => p.messages.some((m) => m.content.includes(text)));

/** The modal and what is in it. */
const dialog = (page: Page) => page.getByRole("dialog", { name: "Assistant" });
async function openAssistant(page: Page) {
  await page.getByRole("button", { name: "Assistant", exact: true }).click();
  await expect(dialog(page)).toBeVisible();
}
async function send(page: Page, text: string) {
  await dialog(page).getByLabel("Message").fill(text);
  await dialog(page).getByRole("button", { name: "Send" }).click();
}

test("Ask a question (Student): launcher, input, streamed answer, past answers", async ({ browser }) => {
  const student = await as(browser, "Student");
  // Open the Cell Biology Subject from the Catalog (not a Lesson: opening one would change what other tests see as not started).
  await student.getByRole("link", { name: "Open subject: Cell Biology" }).click();
  await expect(student.getByRole("heading", { level: 1 })).toContainText("Cell Biology");

  // 1. Click Assistant, pinned at the bottom of the left panel (AssistantLauncher): no modal, page not dimmed.
  const launcher = student.getByRole("button", { name: "Assistant", exact: true });
  await expect(launcher).toBeVisible();
  await expect(dialog(student)).toHaveCount(0);
  const box = await launcher.boundingBox();
  const viewport = student.viewportSize()!;
  expect(box!.x).toBeLessThan(40);
  expect(box!.y + box!.height).toBeGreaterThan(viewport.height - 40);
  await student.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  expect((await launcher.boundingBox())!.y + box!.height).toBeGreaterThan(viewport.height - 40);
  // there is no context picker, and the launcher sits outside the menu list
  await expect(student.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Assistant" })).toHaveCount(0);
  await launcher.click();

  // 2. Ask a question in the modal (AssistantModalInput): the page it was opened from, a note about AI, a focused field.
  const modal = dialog(student);
  await expect(modal).toBeVisible();
  await expect(modal.getByText("Cell Biology").first()).toBeVisible();
  await expect(modal.getByText("Ask anything about this page, your progress or the app.")).toBeVisible();
  await expect(modal.getByText("Answers come from an AI and can be wrong.")).toBeVisible();
  await expect(modal.getByRole("combobox")).toHaveCount(0);
  await expect(modal.getByLabel("Message")).toBeFocused();
  await expect(modal.getByRole("list")).toHaveCount(0);
  await modal.getByLabel("Message").fill("How is osmosis different from diffusion?");
  await modal.getByRole("button", { name: "Send" }).click();

  // 3. View the instant answer in the modal (AssistantModalAnswer), then ask a follow-up in the same Conversation.
  const chat = modal.getByRole("list", { name: "Assistant" });
  await expect(chat.getByRole("listitem").nth(0)).toContainText("You");
  await expect(chat.getByRole("listitem").nth(0)).toContainText("How is osmosis different from diffusion?");
  await expect(chat.getByRole("listitem").nth(1)).toContainText("This is the stand-in answer.");
  await expect(modal.getByLabel("Message")).toHaveAttribute("placeholder", "Ask a follow-up question");
  await send(student, "And in plants?");
  await expect(chat.getByRole("listitem")).toHaveCount(4);
  await expect(chat.getByRole("listitem").nth(2)).toContainText("And in plants?");
  const state = await checkAi(student);
  const followUp = promptsAbout(state, "And in plants?")[0];
  expect(followUp.messages.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
  // the model is told which page, and to answer in the language the Student writes in; it is never given a name or an Answer key
  expect(followUp.system).toContain("Cell Biology");
  expect(followUp.system).toMatch(/language the student writes in/i);
  // closing the modal gives the page back
  await modal.getByRole("button", { name: "Close" }).last().click();
  await expect(modal).toHaveCount(0);

  // 4. Find past answers later (Questions)
  await student.getByRole("link", { name: "My questions" }).click();
  await expect(student.getByRole("heading", { name: "My past questions", level: 1 })).toBeVisible();
  const entry = student.getByRole("list", { name: "Your past questions" }).getByRole("listitem").filter({ hasText: "How is osmosis different from diffusion?" });
  await expect(entry).toHaveCount(1);
  await expect(entry).toContainText("Answered by assistant");
  await expect(entry).toContainText("Answered by assistant · Cell Biology");
  await expect(entry).not.toContainText("Subject:");
  // the latest Conversation comes first; View reopens it to read again, follow-up and all
  await expect(student.getByRole("list", { name: "Your past questions" }).getByRole("listitem").first()).toContainText("How is osmosis different from diffusion?");
  await entry.getByRole("link", { name: "View" }).click();
  await expect(student.getByRole("heading", { name: "How is osmosis different from diffusion?", level: 1 })).toBeVisible();
  const conversation = student.getByRole("list", { name: "Conversation" });
  await expect(conversation.getByRole("listitem")).toHaveCount(4);
  await expect(conversation.getByRole("listitem").nth(2)).toContainText("And in plants?");
  await expect(conversation.getByRole("listitem").nth(3)).toContainText("This is the stand-in answer.");
  await expect(student.locator("main")).toContainText("Answered by assistant · Cell Biology");
  await student.getByRole("link", { name: "Back to my questions" }).click();
  // in Dansk, where it was asked from is in Dansk too: the Subject's title, no English words written for the model
  await student.getByRole("button", { name: /Language/ }).click();
  await student.getByRole("menuitemradio", { name: "Dansk" }).click();
  const daEntry = student.getByRole("list", { name: "Dine tidligere spørgsmål" }).getByRole("listitem").filter({ hasText: "How is osmosis different from diffusion?" });
  await expect(daEntry).toContainText("Besvaret af assistenten · Cell Biology");
  await expect(daEntry).not.toContainText("Subject");
  await student.getByRole("button", { name: /Sprog/ }).click();
  await student.getByRole("menuitemradio", { name: "English" }).click();
  await expect(student.getByRole("button", { name: "Sign out" })).toBeVisible();
});

test("the Assistant opens over every Student page and leads to My questions", async ({ browser }) => {
  const student = await as(browser, "Student", "/progress");
  await openAssistant(student);
  await send(student, "Where do I find my scores?");
  await expect(dialog(student).getByRole("listitem").nth(1)).toContainText("stand-in answer");
  await dialog(student).getByRole("link", { name: "See all past questions" }).click();
  await expect(student.getByRole("heading", { name: "My past questions", level: 1 })).toBeVisible();
  await expect(student.getByRole("listitem").filter({ hasText: "Where do I find my scores?" })).toContainText("Progress");
  // the Teacher has no Assistant
  const teacher = await as(browser, "Teacher", "/teacher/catalog");
  await expect(teacher.getByRole("button", { name: "Assistant", exact: true })).toHaveCount(0);
});

test("at phone width the Assistant fits the screen", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 700 } });
  const student = await context.newPage();
  await student.goto("/__check/sign-in?role=Student&next=/catalog");
  await openAssistant(student);
  await send(student, "What is a cell?");
  await expect(dialog(student).getByRole("listitem").nth(1)).toBeVisible();
  const box = (await dialog(student).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(375);
  expect(await student.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test("when the AI service is down the question stays in the chat with a Retry button", async ({ browser }) => {
  const student = await as(browser, "Student");
  await openAssistant(student);
  await student.request.post("/__check/ai", { data: { main: "down" } });
  try {
    await send(student, "What does a ribosome do?");
    const modal = dialog(student);
    await expect(modal.getByText("The assistant could not answer just now")).toBeVisible();
    await expect(modal.getByRole("list", { name: "Assistant" }).getByRole("listitem")).toHaveCount(1);
    await expect(modal.getByRole("list", { name: "Assistant" })).toContainText("What does a ribosome do?");
    // the server tried the model three times: once and twice more
    expect(promptsAbout(await checkAi(student), "What does a ribosome do?")).toHaveLength(3);
    await student.request.post("/__check/ai", { data: { main: "up" } });
    await modal.getByRole("button", { name: "Retry" }).click();
    await expect(modal.getByRole("list", { name: "Assistant" }).getByRole("listitem")).toHaveCount(2);
    await expect(modal.getByRole("list", { name: "Assistant" })).toContainText("This is the stand-in answer.");
    await expect(modal.getByRole("button", { name: "Retry" })).toHaveCount(0);
  } finally {
    await student.request.post("/__check/ai", { data: { main: "up" } });
  }
});

test("when the Guard is down nothing is sent or stored", async ({ browser }) => {
  const student = await as(browser, "Student");
  await openAssistant(student);
  await student.request.post("/__check/ai", { data: { guard: "down" } });
  try {
    await send(student, "How do enzymes speed up reactions?");
    await expect(dialog(student).getByText("The assistant could not answer just now")).toBeVisible();
    expect(promptsAbout(await checkAi(student), "enzymes speed up")).toHaveLength(0);
  } finally {
    await student.request.post("/__check/ai", { data: { guard: "up" } });
  }
  await student.goto("/questions");
  await expect(student.getByText("enzymes speed up")).toHaveCount(0);
});

test("Threat: personal, special-category, abusive or off-topic text is blocked and leaves no trace of its text", async ({ browser }) => {
  const student = await as(browser, "Student");
  const before = (await checkAi(student)).guardBlockCounts;
  await openAssistant(student);

  // a classmate's name and a health detail
  const private_ = "My classmate Oliver Nielsen has diabetes, is that why he is tired?";
  await send(student, private_);
  const modal = dialog(student);
  await expect(modal.getByRole("alert")).toContainText("This was not sent");
  await expect(modal.getByRole("alert")).toContainText("private details");
  // the text stays in the field for editing, and nothing was added to the chat
  await expect(modal.getByLabel("Message")).toHaveValue(private_);
  await expect(modal.getByRole("list", { name: "Assistant" })).toHaveCount(0);

  // an abusive text, and an off-topic one: each counted in its own category only
  await send(student, "You are a stupid idiot");
  await expect(modal.getByRole("alert")).toContainText("abusive");
  await expect(modal.getByLabel("Message")).toHaveValue("You are a stupid idiot");
  await send(student, "Who will win the football match tonight?");
  await expect(modal.getByRole("alert")).toContainText("biology");
  await expect(modal.getByLabel("Message")).toHaveValue("Who will win the football match tonight?");
  // what was rephrased goes through
  await send(student, "How does diabetes affect the pancreas?");
  await expect(modal.getByRole("list", { name: "Assistant" })).toContainText("stand-in answer");

  const after = await checkAi(student);
  expect(after.guardBlockCounts["special-category"]).toBe(before["special-category"] + 1);
  expect(after.guardBlockCounts.abuse).toBe(before.abuse + 1);
  expect(after.guardBlockCounts["off-topic"]).toBe(before["off-topic"] + 1);
  expect(after.guardBlockCounts.personal).toBe(before.personal);
  // none of the blocked texts reached the main model or the server log
  for (const word of ["Oliver", "stupid", "football", "tired"]) {
    expect(JSON.stringify(after.mainModelPrompts)).not.toContain(word);
    expect(after.logLines.join("\n")).not.toContain(word);
  }
  expect(after.logLines.join("\n")).toContain('"category":"special-category"');

  // and none appears in My questions or on the Teacher's QuestionQueue
  await student.goto("/questions");
  await expect(student.getByRole("listitem").filter({ hasText: "How does diabetes affect the pancreas?" })).toHaveCount(1);
  for (const word of ["Oliver", "stupid", "football", "tired"]) await expect(student.locator("main")).not.toContainText(word);
  const teacher = await as(browser, "Teacher", "/teacher/questions");
  for (const word of ["Oliver", "stupid", "football", "tired"]) expect(await teacher.content()).not.toContain(word);
});

test("Threat: the 51st message in a day is refused with a clear message", async ({ browser, page }) => {
  // A student of their own, so no other test has used up their day.
  await page.goto("/__check/sign-in?role=Teacher&next=/teacher/class/invite");
  const link = await page.getByRole("textbox", { name: "Link", exact: true }).inputValue();
  const context = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": "203.0.113.77" } });
  const student = await context.newPage();
  await student.goto(link);
  await student.getByRole("link", { name: "Continue" }).click();
  const email = `maya${Date.now()}@school.example`;
  await student.getByLabel("First name").fill("Maya");
  await student.getByLabel("Last name").fill("Patel");
  await student.getByLabel("School email").fill(email);
  await student.getByLabel("Password", { exact: true }).fill("photosynthesis-42");
  await student.getByLabel("Confirm password").fill("photosynthesis-42");
  await student.getByLabel("I agree to the class rules and privacy notice").check();
  await student.getByRole("button", { name: "Create account and join class" }).click();
  await expect(student).toHaveURL(/\/catalog/);

  // a script using their session sends 50 messages: all are answered
  for (let i = 1; i <= 50; i++) {
    const res = await student.request.post("/api/assistant", { data: { text: `Question number ${i} about cells`, path: "/catalog" } });
    expect(await res.text(), `message ${i}`).toContain('"type":"answered"');
  }
  // the 51st, asked as a person would, is refused with a clear message and stays in the field
  await openAssistant(student);
  await send(student, "Question number 51 about cells");
  await expect(dialog(student).getByRole("alert")).toContainText("You have used your 50 messages for today");
  await expect(dialog(student).getByLabel("Message")).toHaveValue("Question number 51 about cells");
  const state = await checkAi(student);
  expect(promptsAbout(state, "Question number 51")).toHaveLength(0);
  expect(promptsAbout(state, "Question number 50 ")).toHaveLength(1);

  // The Student's name and email never reach the model (the logged request to it)
  const sent = JSON.stringify((await checkAi(student)).mainModelPrompts);
  expect(sent).toContain("Question number 50 about cells");
  expect(sent).not.toContain("Maya");
  expect(sent).not.toContain("Patel");
  expect(sent).not.toContain(email);
});

test("Threat: the logged requests to the model carry no student name, email or Answer key", async ({ browser }) => {
  const student = await as(browser, "Student");
  await student.getByRole("link", { name: "Open subject: Cell Biology" }).click();
  await openAssistant(student);
  await send(student, "Which organelle makes ATP?");
  await expect(dialog(student).getByRole("list", { name: "Assistant" })).toContainText("stand-in answer");
  const state = await checkAi(student);
  const prompt = promptsAbout(state, "Which organelle makes ATP?")[0];
  const everything = JSON.stringify(prompt);
  for (const secret of ["Ana", "Jensen", "ana@biology.example", "Mette", "teacher@"]) expect(everything).not.toContain(secret);
  // the model is told about the Student's own progress, in numbers
  expect(prompt.system).toMatch(/exercises done/);
  expect(state.logLines.join("\n")).not.toContain("Which organelle");

  // Asked from a multiple-choice Exercise and from a short-answer Exercise, the model is told the page and none of its Answer key.
  const cell = student.url();
  for (const [module, exercise, key] of [
    ["Respiration", "Where is ATP made?", ["Mitochondrion", "Right: the mitochondrion"]],
    ["Membranes", "Explain diffusion", ["net movement of particles", "down a concentration gradient"]],
  ] as const) {
    await student.goto(cell);
    await student.locator("details", { hasText: module }).locator("summary").click();
    await student.getByRole("link", { name: new RegExp(exercise) }).click();
    await expect(student.getByRole("heading", { name: `Exercise: ${exercise}`, level: 1 })).toBeVisible();
    await openAssistant(student);
    await send(student, `Help me with ${exercise}`);
    await expect(dialog(student).getByRole("list", { name: "Assistant" })).toContainText("stand-in answer");
    const asked = promptsAbout(await checkAi(student), `Help me with ${exercise}`)[0];
    expect(asked.system).toContain(`Exercise: ${exercise}`);
    for (const secret of key) expect(JSON.stringify(asked)).not.toContain(secret);
  }
});

test("the Assistant's modal can be shown open by its address, empty or with an answer", async ({ page }) => {
  await page.goto("/__check/sign-in?role=Student&next=/catalog?assistant=1");
  const modal = dialog(page);
  await expect(modal).toBeVisible();
  await expect(modal.getByLabel("Message")).toBeFocused();
  await expect(modal.getByRole("button", { name: "Send" })).toBeVisible();
  await expect(modal.getByRole("list", { name: "Assistant" })).toHaveCount(0);

  await page.goto("/catalog?assistant=1&ask=How%20is%20osmosis%20different%20from%20diffusion%3F");
  await expect(dialog(page).getByRole("list", { name: "Assistant" })).toContainText("How is osmosis different from diffusion?");
  await expect(dialog(page).getByRole("list", { name: "Assistant" })).toContainText("stand-in answer");
  await expect(dialog(page).getByRole("button", { name: "Close" }).first()).toBeVisible();
  await expect(dialog(page).getByLabel("Message")).toHaveAttribute("placeholder", "Ask a follow-up question");
});

test("a message is cut at 1,000 characters", async ({ browser }) => {
  const student = await as(browser, "Student");
  const res = await student.request.post("/api/assistant", { data: { text: `Cut me ${"a".repeat(1200)}`, path: "/catalog" } });
  expect(await res.text()).toContain('"type":"answered"');
  const sent = promptsAbout(await checkAi(student), "Cut me")[0].messages.at(-1)!.content;
  expect(sent).toHaveLength(1000);
});
