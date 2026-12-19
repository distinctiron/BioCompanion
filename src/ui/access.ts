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
