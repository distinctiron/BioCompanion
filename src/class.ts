import { randomInt } from "node:crypto";
import type { Database } from "./db/database";
import { JOIN_CODE_LENGTH } from "./join-code";

export type Class = {
  name: string;
  level: string;
  joinCode: string;
  /** The last day students may join, as YYYY-MM-DD; none means no closing date. */
  joiningClosesOn: string | null;
  joiningClosed: boolean;
};

/** No 0/O/1/I/L: a code is read aloud and typed by hand. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function newJoinCode(): string {
  return Array.from({ length: JOIN_CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

type Row = { name: string; level: string; join_code: string; joining_closes_on: string | null; joining_closed: boolean };
const SELECT = "name, level, join_code, to_char(joining_closes_on, 'YYYY-MM-DD') AS joining_closes_on, joining_closed";
const toClass = (r: Row): Class => ({ name: r.name, level: r.level, joinCode: r.join_code, joiningClosesOn: r.joining_closes_on, joiningClosed: r.joining_closed });

/** The school's time zone: the closing day ends at midnight there, not in UTC. */
export const SCHOOL_TIME_ZONE = "Europe/Copenhagen";

/** Today's date in the school's time zone, as YYYY-MM-DD. */
export function schoolToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: SCHOOL_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Whether new Students may join now: not closed by hand, and the closing day (if any) not past. */
export function joiningOpen(klass: Class, today = schoolToday()): boolean {
  return !klass.joiningClosed && (klass.joiningClosesOn === null || today <= klass.joiningClosesOn);
}

/** The invite link that carries the Join code, on this app's address. */
export function inviteLink(origin: string, code: string): string {
  return `${origin.replace(/\/$/, "")}/join/${code}`;
}

/** The invite link on this app's own address: the setting, else the request's host. */
export function inviteLinkFor(klass: Class, settings: { appUrl?: string }, requestHeaders: Headers): string {
  const origin = settings.appUrl ?? `${requestHeaders.get("x-forwarded-proto") ?? "http"}://${requestHeaders.get("host")}`;
  return inviteLink(origin, klass.joinCode);
}

/** The one Class, its Join code and its joining rules. */
export function classes(db: Database) {
  return {
    async get(): Promise<Class | undefined> {
      const r = (await db.query<Row>(`SELECT ${SELECT} FROM class`))[0];
      return r && toClass(r);
    },
    /** Makes the Class with a fresh Join code; the existing one when there is one already. */
    async create(input: { name: string; level: string }): Promise<Class> {
      await db.query("INSERT INTO class (name, level, join_code) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [input.name.trim(), input.level.trim(), newJoinCode()]);
      return (await this.get())!;
    },
    /** Creates the Class when there is none, else saves its details; says which happened. */
    async save(input: { name: string; level: string; joiningClosesOn: string | null; joiningClosed: boolean }): Promise<{ created: boolean }> {
      const created = !(await this.get());
      if (created) await this.create(input);
      await this.update(input);
      return { created };
    },
    async update(input: { name: string; level: string; joiningClosesOn: string | null; joiningClosed: boolean }): Promise<void> {
      await db.query("UPDATE class SET name = $1, level = $2, joining_closes_on = $3, joining_closed = $4", [input.name.trim(), input.level.trim(), input.joiningClosesOn, input.joiningClosed]);
    },
    /** A new Join code; the old one, and every Invite link with it, stops working. */
    async resetCode(): Promise<string> {
      const code = newJoinCode();
      // The old code is remembered, so its Invite links can say it is no longer valid.
      await db.query("INSERT INTO former_join_codes (code) SELECT join_code FROM class ON CONFLICT DO NOTHING");
      await db.query("UPDATE class SET join_code = $1", [code]);
      return code;
    },
  };
}
