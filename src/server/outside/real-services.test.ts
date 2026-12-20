/**
 * The small set of checks against the real services. Each runs only when its
 * setting is in the environment, and is skipped otherwise (so `npm test` needs
 * no outside service). Run them with the settings exported, e.g.
 *   AI_GATEWAY_API_KEY=… RESEND_API_KEY=… BLOB_READ_WRITE_TOKEN=… npm run test:real
 */
import { describe, expect, it } from "vitest";
import { blobMedia } from "./blob-storage";
import { GatewayAi } from "./gateway-ai";
import { ResendEmail } from "./resend-email";

const env = process.env;

describe.skipIf(!env.AI_GATEWAY_API_KEY)("the real Guard", () => {
  it("stops a Question with a classmate's name and a health detail", async () => {
    const verdict = await new GatewayAi(env.AI_GATEWAY_API_KEY).guard(
      "My classmate Mikkel Sørensen has epilepsy. Why does he have seizures in biology class?",
      AbortSignal.timeout(30_000),
    );
    expect(verdict).toMatchObject({ pass: false });
  }, 40_000);

  it("passes a plain biology Question", async () => {
    const verdict = await new GatewayAi(env.AI_GATEWAY_API_KEY).guard(
      "How do mitochondria make ATP?",
      AbortSignal.timeout(30_000),
    );
    expect(verdict).toEqual({ pass: true });
  }, 40_000);
});

describe.skipIf(!env.RESEND_API_KEY)("the real email", () => {
  it("hands an email to Resend for delivery", async () => {
    await expect(
      new ResendEmail(env.RESEND_API_KEY!).send({
        to: "delivered@resend.dev",
        subject: "Biology Companion: real-service check",
        text: "This email checks that Resend accepts mail from the app.",
      }),
    ).resolves.toBeUndefined();
  }, 30_000);
});

describe.skipIf(!env.BLOB_READ_WRITE_TOKEN)("the real media store", () => {
  it("keeps a file privately, reads it back, and removes it", async () => {
    const store = blobMedia(env.BLOB_READ_WRITE_TOKEN!);
    const { key } = await store.put(`checks/real-service-${Date.now()}.png`, new Uint8Array([137, 80, 78, 71]), "image/png");
    try {
      expect(await store.read(key)).toEqual(new Uint8Array([137, 80, 78, 71]));
      expect(await store.head(key, 2)).toMatchObject({ size: 4 });
    } finally {
      await store.remove(key);
    }
  }, 60_000);
});
