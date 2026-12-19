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
