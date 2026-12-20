import type { Email, EmailMessage } from "./email";

/**
 * Resend's shared sender. It delivers only to the Resend account's own address
 * until the person sets up a sending domain (spec, "Steps for the person").
 */
const from = "Biology Companion <onboarding@resend.dev>";

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** The real email adapter: Resend's HTTP API. */
export class ResendEmail implements Email {
  constructor(
    private readonly apiKey: string,
    private readonly fetchFn: Fetch = (url, init) => fetch(url, init),
  ) {}

  async send(message: EmailMessage) {
    const response = await this.fetchFn("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [message.to], subject: message.subject, text: message.text }),
    });
    // The response body may echo the address; only the status leaves this adapter.
    if (!response.ok) throw new Error(`Resend refused the email (${response.status})`);
  }
}
