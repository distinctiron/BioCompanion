import "server-only";
import { notFound, redirect } from "next/navigation";
import type { Person, Role } from "../people";
import { signedInPerson } from "../app-context";

/** The signed-in person of this role; sends anyone else to Login, and the other role to "not found". */
export async function requireRole(role: Role): Promise<Person> {
  const me = await signedInPerson();
  if (!me) redirect("/login");
  if (me.role !== role) notFound();
  return me;
}

/**
 * For the Teacher's actions over HTTP: the Teacher, or the response to send instead
 * (401 when nobody is signed in, 403 for a Student).
 */
export async function teacherOrResponse(): Promise<Person | Response> {
  const me = await signedInPerson();
  if (!me) return new Response("Sign in first", { status: 401 });
  if (me.role !== "Teacher") return new Response("Only the Teacher may change the catalog", { status: 403 });
  return me;
}

/**
 * For the Student pages that the Teacher may also open in Preview (`?preview=1`): the Student, or
 * the Teacher when Preview was asked for. Preview is decided here, on the server, from who is
 * signed in: a Student who asks for it is simply a Student, and gets the Student's pages (a Draft
 * is not found). The Teacher without it gets "not found", as before.
 */
export async function studentOrPreview(preview: string | undefined): Promise<{ me: Person; preview: boolean }> {
  const me = await signedInPerson();
  if (!me) redirect("/login");
  if (me.role === "Teacher" && preview === "1") return { me, preview: true };
  if (me.role !== "Student") notFound();
  return { me, preview: false };
}
