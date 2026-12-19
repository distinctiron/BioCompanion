import { randomInt } from "node:crypto";
import type { Database } from "./db/database";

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
export const JOIN_CODE_LENGTH = 8;

export function newJoinCode(): string {
  return Array.from({ length: JOIN_CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

type Row = { name: string; level: string; join_code: string; joining_closes_on: string | null; joining_closed: boolean };
const SELECT = "name, level, join_code, to_char(joining_closes_on, 'YYYY-MM-DD') AS joining_closes_on, joining_closed";
const toClass = (r: Row): Class => ({ name: r.name, level: r.level, joinCode: r.join_code, joiningClosesOn: r.joining_closes_on, joiningClosed: r.joining_closed });

/** Whether new Students may join now: not closed by hand, and the closing day (if any) not past. */
export function joiningOpen(c: Class, today = new Date().toISOString().slice(0, 10)): boolean {
  return !c.joiningClosed && (c.joiningClosesOn === null || today <= c.joiningClosesOn);
}

/** The invite link that carries the Join code, on this app's address. */
export function inviteLink(origin: string, code: string): string {
  return `${origin.replace(/\/$/, "")}/join/${code}`;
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
    async update(input: { name: string; level: string; joiningClosesOn: string | null; joiningClosed: boolean }): Promise<void> {
      await db.query("UPDATE class SET name = $1, level = $2, joining_closes_on = $3, joining_closed = $4", [input.name.trim(), input.level.trim(), input.joiningClosesOn, input.joiningClosed]);
    },
    /** A new Join code; the old one, and every Invite link with it, stops working. */
    async resetCode(): Promise<string> {
      const code = newJoinCode();
      await db.query("UPDATE class SET join_code = $1", [code]);
      return code;
    },
    /** The Class, when this is its current Join code. */
    async byCode(code: string): Promise<Class | undefined> {
      const c = await this.get();
      return c && c.joinCode === code.trim().toUpperCase() ? c : undefined;
    },
  };
}
