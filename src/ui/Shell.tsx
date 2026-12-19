import Link from "next/link";
import type { ReactNode } from "react";
import type { Person } from "../people";
import { app, startPage } from "../app-context";
import { flags } from "../flags";
import { labels } from "../i18n/server";
import type { Labels } from "../i18n/labels";
import { AppBar } from "./AppBar";

const ICONS: Record<string, string> = {
  "/catalog": "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M9 7h6",
  "/progress": "M3 3v18h18M7 15l4-4 3 3 6-7",
  "/questions": "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2",
  "/account": "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  "/teacher/catalog": "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M9 7h6",
  "/teacher/media": "M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M9 9h.01",
  "/teacher/questions": "M3 13h5l1 3h6l1-3h5M3 13l3-8h12l3 8v6H3z",
  "/teacher/class": "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 0 0-1.7-1L14.5 3h-4l-.4 3.1a7 7 0 0 0-1.7 1l-2.3-1-2 3.4 2 1.5a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 1.7 1l.4 3.1h4l.4-3.1a7 7 0 0 0 1.7-1l2.3 1 2-3.4-2-1.5c.1-.3.1-.7.1-1z",
  "/teacher/class/invite": "M12 5v14M5 12h14",
  "/teacher/roster": "M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 20v-2a4 4 0 0 0-3-3.9M16 2.1a4 4 0 0 1 0 7.8",
  "/teacher/progress": "M5 21V10M12 21V3M19 21v-7",
  "/teacher/flagged": "M5 21V4M5 4h12l-2 4 2 4H5",
  "/teacher/passkeys": "M15 8a4 4 0 1 0-3.5 4L12 13v2h2v2h2v-2.5L21 10M9 8h.01",
};

function NavIcon({ href }: { href: string }) {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[href] ?? "M5 12h14"} />
    </svg>
  );
}

type NavItem = { key: keyof Labels; href: string };

const STUDENT_MENU: NavItem[] = [
  { key: "catalog", href: "/catalog" },
  { key: "progress", href: "/progress" },
  { key: "myQuestions", href: "/questions" },
  { key: "myAccount", href: "/account" },
];
const TEACHER_MENU: NavItem[] = [
  { key: "catalog", href: "/teacher/catalog" },
  { key: "media", href: "/teacher/media" },
  { key: "questionQueue", href: "/teacher/questions" },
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
 */
export async function Shell({ person, active, children }: { person: Person; active: string; children: ReactNode }) {
  const { lang, t } = await labels(person);
  const menu = person.role === "Teacher" ? TEACHER_MENU : STUDENT_MENU;
  // The Teacher's menu counts the Flags still waiting beside Flagged answers, as sketched; warning only while any wait.
  const waiting = person.role === "Teacher" ? await flags((await app()).db).waitingCount() : null;
  return (
    <div className="shell">
      <AppBar lang={lang} person={person} home={startPage(person.role)} search={{ action: person.role === "Teacher" ? "/teacher/catalog" : "/catalog", label: t.searchSubjects }} />
      <aside className="sidebar">
        <nav aria-label={t.menu}>
          <ul>
            {menu.map((item) => (
              <li key={item.href}>
                {/* Not fetched ahead: a menu page that is not built yet answers "not found", and fetching that ahead leaves a request open on every page. */}
                <Link href={item.href} prefetch={false} className="nav-item" aria-current={item.href === active ? "page" : undefined}>
                  <NavIcon href={item.href} />
                  {t[item.key]}
                  {item.href === "/teacher/flagged" && waiting !== null && (
                    <span className={`badge nav-badge${waiting > 0 ? " warn" : ""}`} data-testid="flags-waiting" title={t.flagsWaiting}>
                      {waiting}
                    </span>
                  )}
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
