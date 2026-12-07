"use client";

import type { ClarificationAnswer, ClarificationQuestion } from "../shared/activityTypes";
import { WizardLabel } from "./WizardLabel";

type Props = {
  questions: ClarificationQuestion[];
  answers: ClarificationAnswer[];
  onChange: (answers: ClarificationAnswer[]) => void;
  onSubmit: () => void;
  onSkip: () => void;
  busy: boolean;
};

/** Preguntas mínimas y accionables antes de gastar la generación completa. */
export function ClarificationStep({ questions, answers, onChange, onSubmit, onSkip, busy }: Props) {
  const answerFor = (questionId: string) => answers.find((item) => item.questionId === questionId)?.answer ?? "";
  const setAnswer = (questionId: string, answer: string) => onChange(questions.map((question) => ({
    questionId: question.id,
    answer: question.id === questionId ? answer : answerFor(question.id),
  })));
  return <section className="clarification-card">
    <div className="type-hint"><strong>Antes de generar, necesitamos precisar algunos puntos.</strong>
      <p>Estas preguntas solo aparecen cuando una ambigüedad puede cambiar la actividad. Puedes responderlas o dejar toda la decisión en manos de los agentes.</p>
    </div>
    {questions.map((question, index) => <label className="field" key={question.id}>
      <WizardLabel>{index + 1}. {question.pregunta}</WizardLabel>
      {question.porQue && <small>{question.porQue}</small>}
      <textarea rows={3} value={answerFor(question.id)} onChange={(event) => setAnswer(question.id, event.target.value)}
        placeholder="Respuesta opcional" disabled={busy} />
    </label>)}
    <div className="wizard-actions">
      <button type="button" className="button secondary" onClick={onSkip} disabled={busy}>Omitir y dejar decidir a los agentes</button>
      <button type="button" className="button primary" onClick={onSubmit} disabled={busy}>
        {busy ? "Generando…" : "Responder y generar"}
      </button>
    </div>
  </section>;
}
