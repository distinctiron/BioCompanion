import type { Settings } from "../settings";

/**
 * The outside services the server reaches, each behind its own interface: the real adapter
 * outside check mode, a stand-in in check mode. There is never a fallback to a stand-in outside check mode.
 */
export type Email = { to: string; subject: string; text: string };
export interface Mailer {
  send(email: Email): Promise<void>;
  /** Stand-in only: what has been "sent". */
  sent?(): Email[];
}
export interface MediaStore {
  put(key: string, data: Uint8Array, contentType: string): Promise<{ key: string }>;
  read(key: string): Promise<Uint8Array | undefined>;
  remove(key: string): Promise<void>;
}
export interface AiGateway {
  generate(req: { system: string; prompt: string; model?: string }): Promise<string>;
}
export type OutsideServices = { email: Mailer; media: MediaStore; ai: AiGateway };

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export function outsideServices(settings: Settings, fetchFn: Fetch = (u, i) => fetch(u, i)): OutsideServices {
  if (settings.checkMode) return { email: logMailer(), media: memoryMedia(), ai: cannedAi() };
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
function logMailer(): Mailer {
  const outbox: Email[] = [];
  return {
    async send(email) {
      outbox.push(email);
      console.log(`[check mode] email to ${email.to}: ${email.subject}\n${email.text}`);
    },
    sent: () => [...outbox],
  };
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
