import { newId, type Database } from "../db/database";
import { people } from "../people";
import { catalog } from "../catalog";
import { lessons } from "../lessons";
import { classes } from "../class";
import { exercises, exerciseInput } from "../exercises";
import { flags } from "../flags";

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
  // A Lesson Exercise (published with its Lesson) and a Module Exercise, both multiple choice.
  const x = exercises(db);
  const mc = async (title: string, prompt: string, options: string[], correct: number, extra: Record<string, string> = {}) => {
    const r = await x.input({ title, type: "multiple-choice", prompt, options, correct: String(correct), instructions: "Choose one answer.", ...extra });
    if (!r.ok) throw new Error(r.error);
    return r.value;
  };
  await x.create({ lessonId: organelles.id }, await mc("Quick check: organelle roles", "Which organelle holds the DNA?", ["The nucleus", "The ribosome", "The cell wall"], 0, { correctFeedback: "Yes, the nucleus holds the DNA.", incorrectFeedback: "Not quite. Re-read the lesson on organelles." }));
  await l.publish(organelles.id);
  const diffusion = (await l.add(cellModules[1].id, { title: "Diffusion", body: "## What is diffusion?\nParticles spread from a crowded side to a sparse side.\n\n## Factors that affect the rate\nTemperature and the concentration gradient." }))!;
  await l.publish(diffusion.id);
  await l.add(cellModules[1].id, { title: "Osmosis (unfinished)", body: "Still being written." });
  const atp = (await x.create({ moduleId: cellModules[2].id }, await mc("Where is ATP made?", "Which organelle makes most of the cell's ATP?", ["Mitochondrion", "Nucleus", "Golgi apparatus"], 0, { correctFeedback: "Right: the mitochondrion.", incorrectFeedback: "Not this time. Think about the powerhouse of the cell." })))!;
  await x.publish(atp.id);
  await c.publish(cell.id);
  const genetics = await c.createSubject({ title: "Genetics", level: "2.g" });
  const dna = await c.addModule(genetics.id, { name: "DNA", summary: "Structure of DNA" });
  await c.publish(genetics.id);
  const hidden = await c.createSubject({ title: "Hidden draft", level: "A-Level biology" });
  const hiddenModule = await c.addModule(hidden.id, { name: "Secret module", summary: "" });
  await l.publish((await l.add(hiddenModule.id, { title: "Secret lesson", body: "Not for students yet." }))!.id);
  // The one Class, so InviteStudents has a Join code and an Invite link to show.
  await classes(db).create({ name: "Biology 2.g", level: "2.g" });
  // A short-answer Module Exercise, and the seeded Student's Attempt at it marked by the AI ("partly"),
  // so the Exercise page has an AI-marked result to show. Last, so the ids above keep their places.
  const sa = exerciseInput({
    title: "Explain diffusion",
    type: "short-answer",
    prompt: "In one or two sentences, what is diffusion?",
    instructions: "Answer in your own words.",
    modelAnswer: "The net movement of particles from where they are crowded to where they are sparse, down a concentration gradient.",
    correctFeedback: "Well put.",
    incorrectFeedback: "Look again at the lesson on diffusion.",
  });
  if (!sa.ok) throw new Error(sa.error);
  const explain = (await x.create({ moduleId: cellModules[1].id }, sa.value))!;
  await x.publish(explain.id);
  const ana = (await peopleStore.seeded("Student"))!;
  await exercises(db, async () => ({ status: "marked", mark: 50 })).submit(ana.id, explain.id, { answer: "Particles move from one side to the other side." });
  // Last, so the ids above keep their places.
  await x.create({ moduleId: hiddenModule.id }, await mc("Secret draft exercise", "Which one is hidden?", ["This one", "That one"], 0));
  // Two past Conversations of the seeded Student's, a few days old, so My questions has something to show.
  const past: [string, string, number][] = [
    ["How does the nucleus differ in prokaryotes?", "Prokaryotes have no nucleus: their DNA lies in the cytoplasm, in a region called the nucleoid.", 3],
    ["Which organelle makes the cell's energy?", "The mitochondrion: it releases energy from food in cellular respiration and stores it as ATP.", 5],
  ];
  for (const [question, answer, daysAgo] of past) {
    const at = new Date(Date.now() - daysAgo * 24 * 3600_000).toISOString();
    const id = newId();
    await db.query(
      "INSERT INTO conversations (id, person_id, page_path, page_label, page_kind, page_title, page_subject, page_subject_id, started_at, updated_at) VALUES ($1, $2, $3, $4, 'subject', $5, $5, $6, $7, $7)",
      [id, ana.id, `/catalog/${cell.id}`, `Subject: ${cell.title}`, cell.title, cell.id, at],
    );
    for (const [role, content] of [["user", question], ["assistant", answer]]) {
      await db.query("INSERT INTO conversation_messages (id, conversation_id, role, content, at) VALUES ($1, $2, $3, $4, $5)", [newId(), id, role, content, at]);
    }
  }

  // Flags on the AI's marks, after everything above so its ids keep their places: Ana's, already
  // reviewed (the Exercise page shows the decision), and Oliver's, still waiting (FlaggedAnswers has one to show).
  const f = flags(db);
  await f.flag(ana.id, explain.id, "I think I explained the gradient.");
  const [reviewed] = await f.waiting();
  await f.decide(reviewed.id, { mark: undefined, comment: "Half marks stand: say that particles move down the concentration gradient." });
  const oliver = (await peopleStore.findOrCreate({ email: "oliver@biology.example", name: "Oliver Nielsen", role: "Student", seeded: true }))!;
  await exercises(db, async () => ({ status: "marked", mark: 0 })).submit(oliver.id, explain.id, { answer: "Particles spread out from high to low concentration until they are even." });
  await f.flag(oliver.id, explain.id, "I said high to low concentration, which is the gradient.");

  // Oliver's Questions to the Assistant, so QuestionQueue has something to group: some asked twice, from a Lesson and from a Subject.
  const asked: [string, "lesson" | "subject", string | null, { id: string; title: string }, string, number][] = [
    ["How is osmosis different from diffusion?", "lesson", "Diffusion", cell, `/catalog/${cell.id}/lessons/${diffusion.id}`, 1],
    ["How is osmosis different from diffusion?", "lesson", "Diffusion", cell, `/catalog/${cell.id}/lessons/${diffusion.id}`, 2],
    ["Why does osmosis need a membrane?", "lesson", "Diffusion", cell, `/catalog/${cell.id}/lessons/${diffusion.id}`, 2],
    ["How do I set up a two-trait Punnett square?", "subject", null, genetics, `/catalog/${genetics.id}`, 1],
    ["How do I set up a two-trait Punnett square?", "subject", null, genetics, `/catalog/${genetics.id}`, 4],
    ["What is a dihybrid cross?", "subject", null, genetics, `/catalog/${genetics.id}`, 4],
  ];
  for (const [question, kind, title, { id: subjectId, title: subject }, path, daysAgo] of asked) {
    const at = new Date(Date.now() - daysAgo * 24 * 3600_000).toISOString();
    const id = newId();
    await db.query(
      "INSERT INTO conversations (id, person_id, page_path, page_label, page_kind, page_title, page_subject, page_subject_id, started_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)",
      [id, oliver.id, path, `Subject: ${subject}`, kind, title ?? subject, subject, subjectId, at],
    );
    for (const [role, content] of [["user", question], ["assistant", "A short answer from the assistant."]]) {
      await db.query("INSERT INTO conversation_messages (id, conversation_id, role, content, at) VALUES ($1, $2, $3, $4, $5)", [newId(), id, role, content, at]);
    }
  }
  // A Lesson the curriculum assistant drafted from Questions, still a Draft, so CatalogEditor shows one ("Draft by assistant").
  const dihybrid = await l.add(dna.id, { title: "Dihybrid crosses", body: "A dihybrid cross follows two traits at once. Each parent passes one allele for each trait." }, { draftedByAssistant: true, from: { count: 31, theme: "Inheritance patterns" } });
  await x.create({ lessonId: dihybrid!.id }, await mc("Predict the 9:3:3:1 ratio", "Which ratio does a dihybrid cross of two heterozygotes give?", ["9:3:3:1", "3:1", "1:1"], 0));
}
