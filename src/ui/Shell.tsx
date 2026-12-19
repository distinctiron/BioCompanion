import Link from "next/link";
import type { ReactNode } from "react";
import type { Person } from "../people";
import { startPage } from "../app-context";
import { labels } from "../i18n/server";
import type { Labels } from "../i18n/labels";
import { AppBar } from "./AppBar";

/** `modules`: the pages spec/app.ui sketches with "Search modules" in the app bar; the others say "Search subjects". */
type NavItem = { key: keyof Labels; href: string; modules?: true };

const STUDENT_MENU: NavItem[] = [
  { key: "catalog", href: "/catalog" },
  { key: "progress", href: "/progress" },
  { key: "myQuestions", href: "/questions" },
  { key: "myAccount", href: "/account" },
];
const TEACHER_MENU: NavItem[] = [
  { key: "catalog", href: "/teacher/catalog", modules: true },
  { key: "media", href: "/teacher/media", modules: true },
  { key: "questionQueue", href: "/teacher/questions", modules: true },
  { key: "classSetup", href: "/teacher/class" },
  { key: "inviteStudents", href: "/teacher/class/invite" },
  { key: "classRoster", href: "/teacher/roster" },
  { key: "classProgress", href: "/teacher/progress" },
  { key: "flaggedAnswers", href: "/teacher/flagged" },
  // Provisional: spec/app.ui sketches no Passkeys page and no such entry. The open question is in
  // the Comments of .scratch/biology-companion/issues/03-teacher-signs-in-with-a-passkey.md.
  { key: "passkeys", href: "/teacher/passkeys" },
];

/**
 * The frame of every signed-in page: the app bar, the left panel with the role's menu and,
 * on Student pages, the Assistant pinned to the bottom of the viewport, apart from the menu items.
 * The app bar's search asks the role's catalog page (Catalog, CatalogEditor), which lists what matches;
 * `searched` is what that page was asked for, shown in the field again.
 */
export async function Shell({ person, active, searched, children }: { person: Person; active: string; searched?: string; children: ReactNode }) {
  const { lang, t } = await labels(person);
  const menu = person.role === "Teacher" ? TEACHER_MENU : STUDENT_MENU;
  const search = {
    action: person.role === "Teacher" ? "/teacher/catalog" : "/catalog",
    label: menu.find((item) => item.href === active)?.modules ? t.searchModules : t.searchSubjects,
    value: searched,
  };
  return (
    <div className="shell">
      <AppBar lang={lang} person={person} home={startPage(person.role)} search={search} />
      <aside className="sidebar">
        <nav aria-label={t.menu}>
          <ul>
            {menu.map((item) => (
              <li key={item.href}>
                {/* Not fetched ahead: a menu page that is not built yet answers "not found", and fetching that ahead leaves a request open on every page. */}
                <Link href={item.href} prefetch={false} className="nav-item" aria-current={item.href === active ? "page" : undefined}>
                  {t[item.key]}
                </Link>
              </li>
            ))}
            <li>
              <form action="/sign-out" method="post">
                <button type="submit" className="nav-item">
                  {t.signOut}
                </button>
              </form>
            </li>
          </ul>
        </nav>
        {person.role === "Student" && (
          <button type="button" className="assistant-launcher btn primary">
            {t.assistant}
          </button>
        )}
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}
