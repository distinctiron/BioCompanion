import "server-only";
import { signedInPerson } from "../app-context";
import type { Person } from "../people";

/** For a Student's own actions over HTTP: the Student, or the response to send instead (401 signed out, 404 for the Teacher). */
export async function studentOrResponse(): Promise<Person | Response> {
  const me = await signedInPerson();
  if (!me) return new Response("Sign in first", { status: 401 });
  if (me.role !== "Student") return new Response("Not found", { status: 404 });
  return me;
}
