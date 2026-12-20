import type { AttemptResult } from "../exercises";
import type { Labels } from "../i18n/labels";

/** The words the result and the answer's alerts need: plain strings, so a client form can be given them. */
export type ResultLabels = Pick<Labels, "yourResult" | "scoreIs" | "aiMarked" | "awaitingMarking" | "awaitingNote" | "yourAnswer" | "markRight" | "markPartly" | "markWrong" | "right" | "incorrect" | "yourReasoning" | "rephraseTitle" | "rephraseNote" | "writeAnAnswer" | "chooseAnAnswer" | "checkAnswer" | "tryAgain" | "flagWaiting" | "flagKept" | "flagChanged" | "teacherComment" | "flagRefused" | "flagNote" | "flagMark" | "answerEverything">;
export const resultLabels = (t: Labels): ResultLabels => ({
  yourResult: t.yourResult, scoreIs: t.scoreIs, aiMarked: t.aiMarked, awaitingMarking: t.awaitingMarking, awaitingNote: t.awaitingNote, yourAnswer: t.yourAnswer,
  markRight: t.markRight, markPartly: t.markPartly, markWrong: t.markWrong, right: t.right, incorrect: t.incorrect, yourReasoning: t.yourReasoning,
  rephraseTitle: t.rephraseTitle, rephraseNote: t.rephraseNote, writeAnAnswer: t.writeAnAnswer, chooseAnAnswer: t.chooseAnAnswer, checkAnswer: t.checkAnswer, tryAgain: t.tryAgain,
  flagWaiting: t.flagWaiting, flagKept: t.flagKept, flagChanged: t.flagChanged, teacherComment: t.teacherComment, flagRefused: t.flagRefused, flagNote: t.flagNote, flagMark: t.flagMark, answerEverything: t.answerEverything,
});

/** The Flag a Student raised on an AI-marked answer: where it stands, what they wrote and what the Teacher answered. */
export type ShownFlag = { status: "waiting" | "kept" | "changed"; note: string; comment: string };

/**
 * A scored answer: the score, which parts were right, the feedback; never the right answer. For a
 * Student's own Attempt, `flagging` gives the Flag on it, whether the last try to flag was refused,
 * and where the form to flag it is posted.
 */
export function ResultPanel({ result, short, note, t, flagging }: { result: AttemptResult; short: boolean; note: string; t: ResultLabels; flagging?: { flag?: ShownFlag; refused: boolean; action: string } }) {
  const flag = flagging?.flag;
  return (
    <section className="panel" aria-label={t.yourResult}>
      <div className="page-head">
        {result.score === null ? <h2>{t.yourResult}</h2> : <h2>{t.scoreIs}: {result.score}%</h2>}
        <span className="spacer" />
        {result.aiMarked && <span className="badge info">{t.aiMarked}</span>}
        <span className={`badge ${result.score === 100 ? "ok" : "warn"}`}>{result.score === null ? t.awaitingMarking : `${result.score}%`}</span>
      </div>
      {result.awaiting && <p>{t.awaitingNote}</p>}
      {short && result.answer && <p className="muted">{t.yourAnswer}: {result.answer}</p>}
      {!result.awaiting && (
        <ul className="rows" aria-label={t.yourResult}>
          {result.parts.map((p, i) => (
            <li key={i} className="row-item">
              <span>{p.label}</span>
              <span className="spacer" />
              <span className={`badge ${p.correct ? "ok" : "warn"}`}>{p.mark ? (p.mark === "right" ? `✓ ${t.markRight}` : p.mark === "partly" ? `◐ ${t.markPartly}` : `✗ ${t.markWrong}`) : p.correct ? `✓ ${t.right}` : `✗ ${t.incorrect}`}</span>
            </li>
          ))}
        </ul>
      )}
      {result.feedback && <p>{result.feedback}</p>}
      {result.reasoning && <p className="muted">{t.yourReasoning}: {result.reasoning}</p>}
      {flag && (
        <p><span className={`badge ${flag.status === "changed" ? "ok" : "info"}`}>{flag.status === "waiting" ? t.flagWaiting : flag.status === "kept" ? t.flagKept : t.flagChanged}</span></p>
      )}
      {flag?.note && <p className="muted">{flag.note}</p>}
      {flag?.comment && <p>{t.teacherComment}: {flag.comment}</p>}
      {flagging?.refused && <p role="alert" className="alert warning">{t.flagRefused}</p>}
      {flagging && result.aiMarked && !result.awaiting && !flag && (
        <form action={flagging.action} method="post" className="form">
          <label className="field">{t.flagNote}<textarea name="note" maxLength={1000} /></label>
          <div className="actions"><button type="submit" className="btn ghost">{t.flagMark}</button></div>
        </form>
      )}
      <p className="muted">{note}</p>
    </section>
  );
}

/** Why an answer was not taken: nothing given, or a short answer the Guard asked to rephrase; for a picture, a click and every question are asked for. */
export function AnswerAlerts({ short, everything, choose, rephrase, t }: { short: boolean; everything?: boolean; choose?: boolean; rephrase?: boolean; t: ResultLabels }) {
  return (
    <>
      {rephrase && <div role="alert" className="alert warning"><div><strong>{t.rephraseTitle}</strong><p>{t.rephraseNote}</p></div></div>}
      {choose && <p role="alert" className="alert warning">{short ? t.writeAnAnswer : everything ? t.answerEverything : t.chooseAnAnswer}</p>}
    </>
  );
}
