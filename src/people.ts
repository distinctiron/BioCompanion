import { newId, type Database } from "./db/database";
import type { Lang } from "./i18n/labels";

export type Role = "Student" | "Teacher";
export const ROLES: Role[] = ["Student", "Teacher"];
export type Person = { id: string; email: string; name: string; role: Role; language: Lang };

const COLUMNS = "id, email, name, role, language";

/** Everyone who can sign in, and what the app keeps about them for sign-in and labels. */
export function people(db: Database) {
  return {
    async byId(id: string): Promise<Person | undefined> {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return undefined;
      return (await db.query<Person>(`SELECT ${COLUMNS} FROM people WHERE id = $1`, [id]))[0];
    },
    /** The person with this email, made when missing. Emails are compared without case. */
    async findOrCreate(p: { email: string; name: string; role: Role; seeded?: boolean }): Promise<Person> {
      const email = p.email.trim().toLowerCase();
      const found = (await db.query<Person>(`SELECT ${COLUMNS} FROM people WHERE email = $1`, [email]))[0];
      if (found) return found;
      return (
        await db.query<Person>(
          `INSERT INTO people (id, email, name, role, seeded) VALUES ($1, $2, $3, $4, $5) RETURNING ${COLUMNS}`,
          [newId(), email, p.name, p.role, p.seeded ?? false],
        )
      )[0];
    },
    /** The seeded person of a role, in check mode. */
    async seeded(role: Role): Promise<Person | undefined> {
      return (await db.query<Person>(`SELECT ${COLUMNS} FROM people WHERE seeded AND role = $1 ORDER BY created_at, email LIMIT 1`, [role]))[0];
    },
    /** How many Students are in the Class. */
    async studentCount(): Promise<number> {
      return Number((await db.query<{ n: string | number }>("SELECT count(*) AS n FROM people WHERE role = 'Student'"))[0].n);
    },
    async setRole(id: string, role: Role): Promise<Person> {
      return (await db.query<Person>(`UPDATE people SET role = $2 WHERE id = $1 RETURNING ${COLUMNS}`, [id, role]))[0];
    },
    async setLanguage(id: string, language: Lang): Promise<void> {
      await db.query("UPDATE people SET language = $2 WHERE id = $1", [id, language]);
    },
  };
}
