import type { Database } from "../db/database";
import { people } from "../people";
import { catalog } from "../catalog";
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
  const c = catalog(db);
  const cell = await c.createSubject({ title: "Cell Biology", level: "1.g" });
  for (const [name, summary] of [["Cell structure", "Organelles and their roles"], ["Membranes", "Transport and diffusion"], ["Respiration", "ATP and the mitochondrion"]]) {
    await c.addModule(cell.id, { name, summary });
  }
  await c.publish(cell.id);
  const genetics = await c.createSubject({ title: "Genetics", level: "2.g" });
  await c.addModule(genetics.id, { name: "DNA", summary: "Structure of DNA" });
  await c.publish(genetics.id);
  await c.createSubject({ title: "Hidden draft", level: "A-Level biology" });
  // The one Class, so InviteStudents has a Join code and an Invite link to show.
  await classes(db).create({ name: "Biology 2.g", level: "2.g" });
}
