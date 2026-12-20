"use client";

import { useState } from "react";
import type { AttemptResult } from "../exercises";
import type { Marking } from "../marking";
import { simulationDocument } from "../simulation";
import { checkStudioAnswer, studentForm, type StudioExercise } from "../studio-exercise";
import { ResultPanel, type ResultLabels } from "./exercise-result";
import { LabelBoard } from "./LabelBoard";
import { postJson } from "./post-json";
import { SimulationFrame } from "./SimulationFrame";

export type TryWords = {
  result: ResultLabels;
  questionN: string; stepsHint: string; stepPosition: string; choosePlace: string;
  dragHint: string; labelsList: string; labelPlaced: string; labelNotPlaced: string; labelMoveKeys: string;
  markFailed: string; markBlocked: string;
  frame: { loading: string; failed: string; title: string; settings: string; result: string; needsScripts: string };
};

/**
 * A drafted exercise tried in the student preview, in its own form, with the same fields the Exercise page
 * has: choices to pick, text to type, steps to give a place, labels to drop on the picture (drawn by the
 * draft's code in the locked frame). Check answer scores it here (a short answer is marked by the marking
 * model through the studio); nothing is saved or counted.
 */
export function StudioExerciseTry({ draftId, exercise, code, words }: { draftId: string; exercise: StudioExercise; code: string; words: TryWords }) {
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [problem, setProblem] = useState("");
  const [pending, setPending] = useState(false);
  const shown = studentForm(draftId, exercise);
  const picture = code ? <SimulationFrame bare doc={simulationDocument({ code, adjustable: [] })} adjustable={[]} words={words.frame} /> : null;
  const t = words.result;

  async function check(form: FormData) {
    setProblem("");
    const answers = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
    if (exercise.type === "short-answer") {
      const answer = (answers.answer ?? "").trim();
      if (!answer) return setProblem(t.writeAnAnswer);
      setPending(true);
      const res = await postJson("/studio/api/mark", { draftId, answer }).catch(() => undefined);
      const marking: Marking = res?.ok ? await res.json() : { status: "unavailable" };
      setPending(false);
      if (marking.status !== "marked") return setProblem(marking.status === "blocked" ? words.markBlocked : words.markFailed);
      const mark = marking.mark === 100 ? "right" : marking.mark === 50 ? "partly" : "wrong";
      return setResult({ score: marking.mark, parts: [{ label: exercise.prompt, correct: mark === "right", mark }], feedback: "", reasoning: "", aiMarked: true, awaiting: false, answer });
    }
    const checked = checkStudioAnswer(draftId, exercise, answers);
    if (checked === "no-answer") return setProblem(exercise.type === "label-diagram" ? t.answerEverything : t.chooseAnAnswer);
    setResult(checked);
  }

  const questions = (exercise.type === "quick-check" || exercise.type === "visualization") && exercise.questions.map((q, i) => (
    <fieldset key={i} className="choices">
      <legend><h4>{words.questionN} {i + 1}: {q.text}</h4></legend>
      {q.choices.map((c, j) => <label key={j} className="check"><input type="radio" name={`q${i}`} value={j} />{c}</label>)}
    </fieldset>
  ));

  return (
    <div className="studio-try">
      <form className="form" aria-label={exercise.prompt} onSubmit={(e) => { e.preventDefault(); void check(new FormData(e.currentTarget)); }}>
        {exercise.type === "multiple-choice" ? (
          <fieldset className="choices">
            <legend><h3>{exercise.prompt}</h3></legend>
            {exercise.choices.map((c, i) => <label key={i} className="check"><input type="radio" name="choice" value={i} />{c}</label>)}
          </fieldset>
        ) : <h3>{exercise.prompt}</h3>}
        {exercise.type === "visualization" && picture && <div className="sim-stage">{picture}</div>}
        {questions}
        {exercise.type === "short-answer" && <label className="field">{t.yourAnswer}<textarea name="answer" /></label>}
        {shown.steps && (
          <fieldset className="choices">
            <legend className="muted">{words.stepsHint}</legend>
            {shown.steps.map((step, j) => (
              <div key={j} className="order-row">
                <span>{step}</span>
                <select className="select" name={`pos${j}`} defaultValue="" aria-label={`${words.stepPosition} ${step}`}>
                  <option value="">{words.choosePlace}</option>
                  {shown.steps!.map((_, k) => <option key={k} value={k + 1}>{k + 1}</option>)}
                </select>
              </div>
            ))}
          </fieldset>
        )}
        {shown.labels && (
          <LabelBoard picture={picture} title={exercise.prompt} labels={shown.labels} hint={words.dragHint} listLabel={words.labelsList} placedText={words.labelPlaced} notPlacedText={words.labelNotPlaced} moveText={words.labelMoveKeys} />
        )}
        {problem && <p role="alert" className="alert warning">{problem}</p>}
        <div className="actions">
          <button type="submit" className="btn primary" disabled={pending}>{t.checkAnswer}</button>
        </div>
      </form>
      {result && <ResultPanel result={result} short={exercise.type === "short-answer"} note="" t={t} />}
    </div>
  );
}
