import { describe, expect, it } from "vitest";
import { standInOutside } from "./stand-ins";

const teacher = "teacher@skole.dk";
const prompt = (text: string) => ({ system: "Help.", messages: [{ role: "user" as const, content: text }] });
const ask = { use: "assistant" as const, freeText: "Why do leaves fall in autumn?", prompt };
const minutes = (n: number) => n * 60_000;

describe("alerts to the Teacher", () => {
  it("emails the Teacher when AI calls keep failing", async () => {
    const { outside, ai, email } = standInOutside({ teacherEmail: teacher });
    ai.mainModelIsDown();

    await outside.ai.ask(ask);
    await outside.ai.ask(ask);
    expect(email.sent()).toEqual([]);
    await outside.ai.ask(ask);

    expect(email.sent()).toHaveLength(1);
    expect(email.sent()[0]).toMatchObject({ to: teacher, subject: expect.stringMatching(/AI calls keep failing/) });
  });

  it("does not alert for failures spread far apart", async () => {
    const { outside, ai, email, clock } = standInOutside({ teacherEmail: teacher });
    ai.guardIsDown();

    for (let i = 0; i < 4; i++) {
      await outside.ai.ask(ask);
      clock.advance(minutes(11));
    }

    expect(email.sent()).toEqual([]);
  });

  it("sends one failure alert an hour, not one per failure", async () => {
    const { outside, ai, email, clock } = standInOutside({ teacherEmail: teacher });
    ai.guardIsDown();

    for (let i = 0; i < 6; i++) await outside.ai.ask(ask);
    expect(email.sent()).toHaveLength(1);

    clock.advance(minutes(61));
    for (let i = 0; i < 3; i++) await outside.ai.ask(ask);
    expect(email.sent()).toHaveLength(2);
  });

  it("emails the Teacher once when the spending limit is reached", async () => {
    const { outside, ai, email } = standInOutside({ teacherEmail: teacher });
    ai.spendingLimitReached();

    await outside.ai.ask(ask);
    await outside.ai.ask(ask);

    expect(email.sent()).toHaveLength(1);
    expect(email.sent()[0]).toMatchObject({ to: teacher, subject: expect.stringMatching(/spending limit/) });
  });

  it("never puts the prompt in the alert", async () => {
    const { outside, ai, email } = standInOutside({ teacherEmail: teacher });
    ai.mainModelIsDown();

    for (let i = 0; i < 3; i++) await outside.ai.ask(ask);

    expect(JSON.stringify(email.sent())).not.toContain("leaves");
  });

  it("does not alert when the Guard blocks text", async () => {
    const { outside, ai, email } = standInOutside({ teacherEmail: teacher });
    ai.guardBlocks(ask.freeText, "off-topic");

    for (let i = 0; i < 5; i++) await outside.ai.ask(ask);

    expect(email.sent()).toEqual([]);
  });
});
