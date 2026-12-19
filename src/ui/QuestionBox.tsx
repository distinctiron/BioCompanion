"use client";
import { useState } from "react";

/** A question beside a Visualization as the form has it: what was typed or saved, in the fields the form posts. */
export type QuestionSlot = { text: string; format: string; truth: string; options: string[]; correct: string };
const CHOICE_SLOTS = 4;

/**
 * ExerciseEditor: one question box beside a Visualization. Only the chosen format's answer is shown:
 * True/False for a true-or-false question, the choices for a pick-one. What is typed in the other
 * stays (hidden) in case the Teacher switches back; the saved question is read by its format alone.
 */
export function QuestionBox(props: {
  n: number;
  q: QuestionSlot;
  labels: { questionN: string; questionText: string; formatField: string; formatTrueFalse: string; formatPickOne: string; rightIsTrue: string; rightIsFalse: string; choiceN: string; choiceRight: string };
}) {
  const { n: i, q, labels: t } = props;
  const [format, setFormat] = useState(q.format === "choice" ? "choice" : "true-false");
  return (
    <fieldset className="question-box" aria-label={`${t.questionN} ${i + 1}`}>
      <legend>{t.questionN} {i + 1}</legend>
      <label className="field">{t.questionText}<input name={`q${i}text`} defaultValue={q.text} /></label>
      <label className="field">{t.formatField}
        <select name={`q${i}format`} value={format} onChange={(e) => setFormat(e.target.value)}>
          <option value="true-false">{t.formatTrueFalse}</option>
          <option value="choice">{t.formatPickOne}</option>
        </select>
      </label>
      <div className="radios" hidden={format !== "true-false"}>
        <label className="check"><input type="radio" name={`q${i}truth`} value="true" defaultChecked={q.truth === "true"} />{t.rightIsTrue}</label>
        <label className="check"><input type="radio" name={`q${i}truth`} value="false" defaultChecked={q.truth === "false"} />{t.rightIsFalse}</label>
      </div>
      <div className="form" hidden={format !== "choice"}>
        {Array.from({ length: CHOICE_SLOTS }, (_, k) => (
          <div key={k} className="option-row">
            <label className="field">{t.choiceN} {String.fromCharCode(65 + k)}<input name={`q${i}option`} defaultValue={q.options[k]} /></label>
            <label className="check"><input type="radio" name={`q${i}correct`} value={k} defaultChecked={q.correct === String(k)} />{t.choiceRight} {String.fromCharCode(65 + k)}</label>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
