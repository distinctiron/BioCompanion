"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { app } from "@/app-context";
import { requireRole } from "@/ui/access";
import { classes, inviteLinkFor } from "@/class";

const formText = (form: FormData, field: string) => String(form.get(field) ?? "").trim();

/** Creates the Class (when there is none) or saves its details and joining rules, then goes to the invites. */
export async function saveClass(form: FormData) {
  await requireRole("Teacher");
  const { db } = await app();
  const store = classes(db);
  const name = formText(form, "name");
  const level = formText(form, "level");
  if (!name || !level) redirect("/teacher/class?problem=1");
  const date = formText(form, "closes");
  const { created } = await store.save({ name, level, joiningClosesOn: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null, joiningClosed: form.get("closed") === "on" });
  redirect(created ? "/teacher/class/invite" : "/teacher/class?saved=1");
}

export async function resetJoinCode() {
  await requireRole("Teacher");
  await classes((await app()).db).resetCode();
  redirect("/teacher/class/invite");
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Sends the Invite link to each email on its own line. */
export async function sendInvites(form: FormData) {
  await requireRole("Teacher");
  const { db, services, settings } = await app();
  const klass = await classes(db).get();
  if (!klass) redirect("/teacher/class");
  const emails = [...new Set(formText(form, "emails").split(/[\s,;]+/).map((e) => e.toLowerCase()).filter(Boolean))];
  if (!emails.length || !emails.every((e) => EMAIL.test(e))) redirect("/teacher/class/invite?problem=emails");
  const link = inviteLinkFor(klass, settings, await headers());
  try {
    for (const to of emails) {
      await services.email.send({ to, subject: `Join ${klass.name} on Biology Companion`, text: `You are invited to join ${klass.name}.\n\nOpen this link to join: ${link}\nJoin code: ${klass.joinCode}\n` });
    }
  } catch {
    redirect("/teacher/class/invite?problem=send");
  }
  redirect(`/teacher/class/invite?sent=${emails.length}`);
}
