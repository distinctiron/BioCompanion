import type { AttemptResult } from "../exercises";
import type { Labels } from "../i18n/labels";

/** The words the result and the answer's alerts need: plain strings, so a client form can be given them. */
export type ResultLabels = Pick<Labels, "yourResult" | "scoreIs" | "aiMarked" | "awaitingMarking" | "awaitingNote" | "yourAnswer" | "markRight" | "markPartly" | "markWrong" | "right" | "incorrect" | "yourReasoning" | "rephraseTitle" | "rephraseNote" | "writeAnAnswer" | "chooseAnAnswer" | "checkAnswer" | "tryAgain">;
export const resultLabels = (t: Labels): ResultLabels => ({
  yourResult: t.yourResult, scoreIs: t.scoreIs, aiMarked: t.aiMarked, awaitingMarking: t.awaitingMarking, awaitingNote: t.awaitingNote, yourAnswer: t.yourAnswer,
  markRight: t.markRight, markPartly: t.markPartly, markWrong: t.markWrong, right: t.right, incorrect: t.incorrect, yourReasoning: t.yourReasoning,
  rephraseTitle: t.rephraseTitle, rephraseNote: t.rephraseNote, writeAnAnswer: t.writeAnAnswer, chooseAnAnswer: t.chooseAnAnswer, checkAnswer: t.checkAnswer, tryAgain: t.tryAgain,
});

/** A scored answer: the score, which parts were right, the feedback; never the right answer. */
export function ResultPanel({ result, short, note, t }: { result: AttemptResult; short: boolean; note: string; t: ResultLabels }) {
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
      <p className="muted">{note}</p>
    </section>
  );
}

/** Why an answer was not taken: nothing given, or a short answer the Guard asked to rephrase. */
export function AnswerAlerts({ short, choose, rephrase, t }: { short: boolean; choose?: boolean; rephrase?: boolean; t: ResultLabels }) {
  return (
    <>
      {rephrase && <div role="alert" className="alert warning"><div><strong>{t.rephraseTitle}</strong><p>{t.rephraseNote}</p></div></div>}
      {choose && <p role="alert" className="alert warning">{short ? t.writeAnAnswer : t.chooseAnAnswer}</p>}
    </>
  );
}
