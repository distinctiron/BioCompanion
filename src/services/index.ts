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
export interface MediaStore {
  put(key: string, data: Uint8Array, contentType: string): Promise<{ key: string }>;
  read(key: string): Promise<Uint8Array | undefined>;
  remove(key: string): Promise<void>;
}
export interface AiGateway {
  generate(req: { system: string; prompt: string; model?: string }): Promise<string>;
}
export type OutsideServices = {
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

export function outsideServices(settings: Settings, fetchFn: Fetch = (u, i) => fetch(u, i)): OutsideServices {
  if (settings.checkMode) {
    const outbox = logMailer();
    return { email: outbox, media: memoryMedia(), ai: cannedAi(), checkMail: () => outbox.sent() };
  }
  return {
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
    async put(key, data, contentType) {
      const { put } = await import("@vercel/blob");
      const blob = await put(key, Buffer.from(data), { access: "private", contentType, token, addRandomSuffix: true });
      return { key: blob.pathname };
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
    async put(key, data) {
      files.set(key, data);
      return { key };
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
