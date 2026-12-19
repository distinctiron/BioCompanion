import { afterEach, describe, expect, it } from "vitest";
import { app, personFromSession, resetApp } from "@/app-context";
import { people } from "@/people";
import { sealSession } from "@/session";

afterEach(() => {
  delete process.env.FACTORY_CHECK;
  resetApp();
});

describe("a Teacher's session", () => {
  it("holds no one when the passkey it was signed in with is not registered", async () => {
    process.env.FACTORY_CHECK = "1";
    resetApp();
    const { db, settings } = await app();
    const teacher = (await people(db).seeded("Teacher"))!;
    const cookie = sealSession({ personId: teacher.id, passkeyId: "11111111-1111-4111-8111-111111111111" }, settings.sessionSecret);
    expect(await personFromSession(cookie)).toBeUndefined();
  });
});
