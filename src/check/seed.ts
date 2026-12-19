import type { Database } from "../db/database";
import { people } from "../people";
import { classes } from "../class";

/**
 * The data check mode starts with: one person for each role (the first of each role is
 * the one /__check/sign-in signs in as), and enough content for every page to show what it is for.
 * Later tickets add their content here.
 */
export async function seed(db: Database): Promise<void> {
  const peopleStore = people(db);
  await peopleStore.findOrCreate({ email: "teacher@biology.example", name: "Mette Lund", role: "Teacher", seeded: true });
  await peopleStore.findOrCreate({ email: "ana@biology.example", name: "Ana Jensen", role: "Student", seeded: true });
  await peopleStore.findOrCreate({ email: "oliver@biology.example", name: "Oliver Nielsen", role: "Student", seeded: true });
  // The one Class, so InviteStudents has a Join code and an Invite link to show.
  await classes(db).create({ name: "Biology 2.g", level: "2.g" });
}
