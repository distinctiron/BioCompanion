import { outsideServices as guardedServices, type OutsideServices as GuardedServices } from "../server/outside/services";
import type { Database } from "../db/database";
import type { Settings } from "../settings";
import { Outbox } from "../server/outside/email";

/**
 * The outside services the server reaches, each behind its own interface: the real adapter
 * outside check mode, a stand-in in check mode. There is never a fallback to a stand-in outside check mode.
 */
export type Email = { to: string; subject: string; text: string };
export interface Mailer {
  send(email: Email): Promise<void>;
}
/**
 * Where the browser sends a file: straight to Blob with a client token (so no request body
 * passes through a Vercel Function, whose limit is 4.5 MB), or to this app (the stand-in).
 */
export type UploadTarget = { via: "blob"; clientToken: string } | { via: "app" };
export interface MediaStore {
  /** Lets the browser store one file of this type and at most `maxBytes` under `key`, until `validUntil` (ms). */
  uploadTarget(key: string, contentType: string, maxBytes: number, validUntil?: number): Promise<UploadTarget>;
  /** Stores a file under exactly `key`. */
  put(key: string, data: Uint8Array, contentType: string): Promise<{ key: string }>;
  /** A stored file's size and its first `bytes` bytes, without reading the rest. */
  head(key: string, bytes: number): Promise<{ size: number; start: Uint8Array } | undefined>;
  read(key: string): Promise<Uint8Array | undefined>;
  remove(key: string): Promise<void>;
}
export interface AiGateway {
  generate(req: { system: string; prompt: string; model?: string }): Promise<string>;
}
export type OutsideServices = {
  /** The AI behind the Guard (and the records of its blocks): the only way a Student's text reaches a model. */
  guarded: GuardedServices;
  email: Mailer;
  media: MediaStore;
  ai: AiGateway;
  /**
   * Check mode only: every email the stand-in "sent", oldest first. A plain function rather than
   * the Outbox itself, so whoever reads it needs no class: the app lives on globalThis and may have
   * been made by another bundle (a route's), whose classes are not this bundle's.
   */
  checkMail?: () => Email[];
};

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** The Guard's block counts and alert state live in the app's database, outside check mode. */
export function outsideServices(settings: Settings, fetchFn: Fetch = (u, i) => fetch(u, i), db?: Database): OutsideServices {
  const makeGuarded = () =>
    settings.checkMode
    ? guardedServices({ FACTORY_CHECK: "1" })
    : guardedServices(
        {
          TEACHER_EMAIL: settings.teacherEmail,
          AI_GATEWAY_API_KEY: settings.aiGatewayApiKey,
          VERCEL: process.env.VERCEL,
          BLOB_READ_WRITE_TOKEN: settings.blobToken,
          RESEND_API_KEY: settings.resendApiKey,
        },
        { db: db && { query: async <T>(text: string, params?: unknown[]) => ({ rows: await db.query<T>(text, params) }) } },
      );
  // Built on first use, so a caller that never marks anything needs no database client for the Guard's records.
  let built: GuardedServices | undefined;
  const guarded = { get ai() { return (built ??= makeGuarded()).ai; }, get email() { return (built ??= makeGuarded()).email; }, get storage() { return (built ??= makeGuarded()).storage; }, get check() { return (built ??= makeGuarded()).check; }, guardBlockCounts: () => (built ??= makeGuarded()).guardBlockCounts() } as GuardedServices;
  if (settings.checkMode) {
    const outbox = logMailer();
    return { guarded, email: outbox, media: memoryMedia(), ai: cannedAi(), checkMail: () => outbox.sent() };
  }
  return {
    guarded,
    email: resendMailer(settings.resendApiKey!, fetchFn),
    media: blobMedia(settings.blobToken!),
    ai: gatewayAi(settings.aiGatewayApiKey, fetchFn),
  };
}

// ---- Resend
const FROM = "Biology Companion <onboarding@resend.dev>";
function resendMailer(key: string, fetchFn: Fetch): Mailer {
  return {
    async send({ to, subject, text }) {
      const res = await fetchFn("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({ from: FROM, to: [to], subject, text }),
      });
      if (!res.ok) throw new Error(`Resend refused the email (${res.status})`);
    },
  };
}
/** Check mode's mail: written to the log, and kept so the check inbox (/__check/mail) can show it. */
function logMailer(): Outbox {
  return new Outbox((line) => console.log(line));
}

// ---- Vercel Blob (private)
function blobMedia(token: string): MediaStore {
  return {
    async uploadTarget(key, contentType, maxBytes, validUntil = Date.now() + 60 * 60_000) {
      const { generateClientTokenFromReadWriteToken } = await import("@vercel/blob/client");
      const clientToken = await generateClientTokenFromReadWriteToken({
        token, pathname: key, allowedContentTypes: [contentType], maximumSizeInBytes: maxBytes, validUntil, addRandomSuffix: false, allowOverwrite: false,
      });
      return { via: "blob", clientToken };
    },
    async put(key, data, contentType) {
      const { put } = await import("@vercel/blob");
      const blob = await put(key, Buffer.from(data), { access: "private", contentType, token, addRandomSuffix: false });
      return { key: blob.pathname };
    },
    async head(key, bytes) {
      const { get } = await import("@vercel/blob");
      const found = await get(key, { access: "private", token });
      if (!found || !found.stream) return undefined;
      const reader = found.stream.getReader();
      const parts: Uint8Array[] = [];
      let have = 0;
      while (have < bytes) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        have += value.length;
      }
      await reader.cancel();
      const start = new Uint8Array(Buffer.concat(parts).subarray(0, bytes));
      return { size: found.blob.size ?? have, start };
    },
    async read(key) {
      const { get } = await import("@vercel/blob");
      const found = await get(key, { access: "private", token });
      if (!found) return undefined;
      return new Uint8Array(await new Response(found.stream).arrayBuffer());
    },
    async remove(key) {
      const { del } = await import("@vercel/blob");
      await del(key, { token });
    },
  };
}
function memoryMedia(): MediaStore {
  const files = new Map<string, Uint8Array>();
  return {
    async uploadTarget() {
      return { via: "app" };
    },
    async put(key, data) {
      files.set(key, data);
      return { key };
    },
    async head(key, bytes) {
      const f = files.get(key);
      return f && { size: f.length, start: f.subarray(0, bytes) };
    },
    async read(key) {
      return files.get(key);
    },
    async remove(key) {
      files.delete(key);
    },
  };
}

// ---- Vercel AI Gateway (OpenAI-compatible); on Vercel the deployment's own OIDC token is used.
const DEFAULT_MODEL = "openai/gpt-4o-mini";
function gatewayAi(key: string | undefined, fetchFn: Fetch): AiGateway {
  return {
    async generate({ system, prompt, model }) {
      const token = key ?? process.env.VERCEL_OIDC_TOKEN;
      const res = await fetchFn("https://ai-gateway.vercel.sh/v1/chat/completions", {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ model: model ?? DEFAULT_MODEL, messages: [{ role: "system", content: system }, { role: "user", content: prompt }] }),
      });
      if (!res.ok) throw new Error(`The AI Gateway did not answer (${res.status})`);
      const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      return json.choices?.[0]?.message?.content ?? "";
    },
  };
}
function cannedAi(): AiGateway {
  return {
    async generate() {
      return "This is the check-mode stand-in for the AI. A real answer would appear here.";
    },
  };
}
