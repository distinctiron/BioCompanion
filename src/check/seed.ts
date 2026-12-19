import type { Database } from "../db/database";
import { people } from "../people";
import { catalog } from "../catalog";
import { lessons } from "../lessons";
import { classes } from "../class";

/** The seeded Teacher's address: in check mode it stands for TEACHER_EMAIL. */
export const CHECK_TEACHER_EMAIL = "teacher@biology.example";

/**
 * The data check mode starts with: one person for each role (the first of each role is
 * the one /__check/sign-in signs in as), and enough content for every page to show what it is for.
 * Later tickets add their content here.
 */
export async function seed(db: Database): Promise<void> {
  const peopleStore = people(db);
  await peopleStore.findOrCreate({ email: CHECK_TEACHER_EMAIL, name: "Mette Lund", role: "Teacher", seeded: true });
  await peopleStore.findOrCreate({ email: "ana@biology.example", name: "Ana Jensen", role: "Student", seeded: true });
  await peopleStore.findOrCreate({ email: "oliver@biology.example", name: "Oliver Nielsen", role: "Student", seeded: true });
  const c = catalog(db);
  const l = lessons(db);
  const cell = await c.createSubject({ title: "Cell Biology", level: "1.g" });
  const cellModules = [];
  for (const [name, summary] of [["Cell structure", "Organelles and their roles"], ["Membranes", "Transport and diffusion"], ["Respiration", "ATP and the mitochondrion"]]) {
    cellModules.push(await c.addModule(cell.id, { name, summary }));
  }
  const organelles = (await l.add(cellModules[0].id, { title: "Organelles", body: "## What are organelles?\nOrganelles are the small working parts of a cell.\n\nThe nucleus holds the DNA." }))!;
  await l.publish(organelles.id);
  const diffusion = (await l.add(cellModules[1].id, { title: "Diffusion", body: "## What is diffusion?\nParticles spread from a crowded side to a sparse side.\n\n## Factors that affect the rate\nTemperature and the concentration gradient." }))!;
  await l.publish(diffusion.id);
  await l.add(cellModules[1].id, { title: "Osmosis (unfinished)", body: "Still being written." });
  await c.publish(cell.id);
  const genetics = await c.createSubject({ title: "Genetics", level: "2.g" });
  await c.addModule(genetics.id, { name: "DNA", summary: "Structure of DNA" });
  await c.publish(genetics.id);
  const hidden = await c.createSubject({ title: "Hidden draft", level: "A-Level biology" });
  const hiddenModule = await c.addModule(hidden.id, { name: "Secret module", summary: "" });
  await l.publish((await l.add(hiddenModule.id, { title: "Secret lesson", body: "Not for students yet." }))!.id);
  // The one Class, so InviteStudents has a Join code and an Invite link to show.
  await classes(db).create({ name: "Biology 2.g", level: "2.g" });
}
