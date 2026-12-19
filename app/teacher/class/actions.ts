"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { app } from "@/app-context";
import { requireRole } from "@/ui/access";
import { classes, inviteLink } from "@/class";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** Creates the Class (when there is none) or saves its details and joining rules, then goes to the invites. */
export async function saveClass(form: FormData) {
  await requireRole("Teacher");
  const { db } = await app();
  const store = classes(db);
  const name = text(form, "name");
  const level = text(form, "level");
  if (!name || !level) redirect("/teacher/class?problem=1");
  const existed = !!(await store.get());
  if (!existed) await store.create({ name, level });
  const date = text(form, "closes");
  await store.update({ name, level, joiningClosesOn: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null, joiningClosed: form.get("closed") === "on" });
  redirect(existed ? "/teacher/class?saved=1" : "/teacher/class/invite");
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
  const c = await classes(db).get();
  if (!c) redirect("/teacher/class");
  const emails = [...new Set(text(form, "emails").split(/[\s,;]+/).map((e) => e.toLowerCase()).filter(Boolean))];
  if (!emails.length || !emails.every((e) => EMAIL.test(e))) redirect("/teacher/class/invite?problem=emails");
  const h = await headers();
  const origin = settings.appUrl ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const link = inviteLink(origin, c.joinCode);
  try {
    for (const to of emails) {
      await services.email.send({ to, subject: `Join ${c.name} on Biology Companion`, text: `You are invited to join ${c.name}.\n\nOpen this link to join: ${link}\nJoin code: ${c.joinCode}\n` });
    }
  } catch {
    redirect("/teacher/class/invite?problem=send");
  }
  redirect(`/teacher/class/invite?sent=${emails.length}`);
}
