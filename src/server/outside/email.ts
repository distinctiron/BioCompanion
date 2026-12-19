/** The email port: Resend on the target, an outbox in tests and check mode. */
export type EmailMessage = { to: string; subject: string; text: string };

export interface Email {
  /** Sends one email. Throws when it could not be handed to the mail service. */
  send(message: EmailMessage): Promise<void>;
}

/**
 * The stand-in email: keeps every message in an outbox. In check mode it also
 * writes each message to stdout, so the seeded people's mail can be read there.
 */
export class Outbox implements Email {
  private messages: EmailMessage[] = [];

  constructor(private readonly echo?: (line: string) => void) {}

  async send(message: EmailMessage) {
    this.messages.push(message);
    this.echo?.(`[check mode email] to ${message.to}: ${message.subject}\n${message.text}`);
  }

  sent(): EmailMessage[] {
    return [...this.messages];
  }
}
