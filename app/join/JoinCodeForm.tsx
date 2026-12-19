"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { LABELS, type Lang } from "@/i18n/labels";
import type { CodeCheck } from "@/joining";
import { FriendlyError } from "@/ui/FriendlyError";

const CODE_LENGTH = 8;
const normalise = (typed: string) => typed.toUpperCase().replace(/[\s-]/g, "");

/** The Join code field: checked as soon as all 8 characters are typed, the answer shown under it. */
export function JoinCodeForm({ lang, initialCode, initialCheck }: { lang: Lang; initialCode: string; initialCheck?: CodeCheck }) {
  const t = LABELS[lang];
  const [code, setCode] = useState(initialCode);
  const [check, setCheck] = useState<CodeCheck | "checking" | "failed" | undefined>(initialCheck);
  const latest = useRef(0);

  async function send(typed: string) {
    const mine = ++latest.current;
    setCheck("checking");
    try {
      const res = await fetch("/api/join/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: typed }) });
      if (!res.ok) throw new Error(String(res.status));
      const result = (await res.json()) as CodeCheck;
      if (mine === latest.current) setCheck(result);
    } catch {
      if (mine === latest.current) setCheck("failed");
    }
  }

  function onChange(value: string) {
    setCode(value);
    if (normalise(value).length === CODE_LENGTH) void send(value);
    else {
      latest.current++;
      setCheck(undefined);
    }
  }

  /** A code that cannot be right (wrong length) is refused here, without asking the server. */
  function onBlur() {
    if (code.trim() !== "" && normalise(code).length !== CODE_LENGTH) setCheck({ ok: false, reason: "wrong" });
  }

  return (
    <form className="form" onSubmit={(e) => {
        e.preventDefault();
        onBlur();
      }} noValidate>
      <label className="field">
        <span>{t.classCode}</span>
        <input
          name="code"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder={t.classCodePlaceholder}
          value={code}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          aria-invalid={typeof check === "object" && !check.ok}
          aria-describedby="code-answer"
        />
      </label>
      <div id="code-answer">
        {check === "checking" && <p className="muted">{t.checkingCode}</p>}
        {check === "failed" && <FriendlyError title={t.somethingWentWrong} message={t.couldNotLoad} retryLabel={t.tryAgain} onRetry={() => void send(code)} />}
        {typeof check === "object" && !check.ok && (
          <p className="field-error" role="alert">
            {t[check.reason]}
          </p>
        )}
        {typeof check === "object" && check.ok && (
          <div className="alert success" role="status">
            <strong>{t.codeAccepted}</strong>
            <p>
              {check.className} · {check.level}
            </p>
          </div>
        )}
      </div>
      {typeof check === "object" && check.ok && (
        <Link className="btn primary block" href={`/sign-up?code=${encodeURIComponent(check.code)}`}>
          {t.continue}
        </Link>
      )}
    </form>
  );
}
