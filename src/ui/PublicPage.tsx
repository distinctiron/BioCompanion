import type { ReactNode } from "react";
import type { Lang } from "../i18n/labels";
import { AppBar } from "./AppBar";
import { Logo } from "./Logo";

/** A page for someone not signed in (Login, JoinClass, SignUp): the plant, a heading and a line, then the page's cards. */
export function PublicPage({ lang, heading, intro, children }: { lang: Lang; heading: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="public">
      <AppBar lang={lang} home="/login" />
      <main className="login">
        <div className="public-column">
          <div className="login-head">
            <Logo size={48} />
            <h1>{heading}</h1>
            {intro}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
