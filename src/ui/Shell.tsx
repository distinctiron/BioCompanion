import Link from "next/link";
import type { ReactNode } from "react";
import type { Person } from "../people";
import { app, startPage } from "../app-context";
import { labels } from "../i18n/server";
import type { Labels } from "../i18n/labels";
import { flags } from "../flags";
import { AppBar } from "./AppBar";
import { AssistantModal, type AssistantWords } from "./AssistantModal";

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
  const waiting = person.role === "Teacher" ? await flags((await app()).db).waitingCount() : 0;
  const demo = person.role === "Student" && (await app()).settings.checkMode;
  const menu = person.role === "Teacher" ? TEACHER_MENU : STUDENT_MENU;
  return (
    <div className="shell">
      <AppBar lang={lang} person={person} home={startPage(person.role)} />
      <aside className="sidebar">
        <nav aria-label={t.menu}>
          <ul>
            {menu.map((item) => (
              <li key={item.href}>
                {/* Not fetched ahead: a menu page that is not built yet answers "not found", and fetching that ahead leaves a request open on every page. */}
                <Link href={item.href} prefetch={false} className="nav-item" aria-current={item.href === active ? "page" : undefined}>
                  {t[item.key]}
                  {item.href === "/teacher/flagged" && waiting > 0 && <span className="badge warn nav-count" aria-label={`${waiting} ${t.flagsWaitingCount}`}>{waiting}</span>}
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
        {person.role === "Student" && <AssistantModal words={assistantWords(t)} demo={demo} />}
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}

function assistantWords(t: Labels): AssistantWords {
  return {
    assistant: t.assistant, intro: t.assistantIntro, aiNote: t.assistantAiNote, message: t.assistantMessage,
    firstPlaceholder: t.assistantFirstPlaceholder, followUpPlaceholder: t.assistantFollowUpPlaceholder, send: t.assistantSend,
    close: t.assistantClose, you: t.assistantYou, reply: t.assistantReply, thinking: t.assistantThinking, seeAll: t.assistantSeeAll,
    couldNot: t.assistantCouldNot, retry: t.assistantRetry, limit: t.assistantLimit, busy: t.assistantBusy, paused: t.assistantPaused,
    blocked: { personal: t.assistantBlockedPersonal, "special-category": t.assistantBlockedSpecial, abuse: t.assistantBlockedAbuse, "off-topic": t.assistantBlockedOffTopic },
  };
}
