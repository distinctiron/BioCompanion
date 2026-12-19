import { redirect } from "next/navigation";
import { signedInPerson } from "@/i18n/server";
import { startPage } from "@/app-context";

export default async function Home() {
  const me = await signedInPerson();
  redirect(me ? startPage(me.role) : "/login");
}
