"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { EXAM_TYPES, type ActivityTypeOption, type Discount, type StoredActivity, type WizardLimits } from "../shared/activityTypes";
import { RubricStep } from "./RubricStep";
import { draftFromActivity, stepError, toRubricParams, type WizardDraft } from "./wizardState";

/** Edición = reutilizar el último paso del wizard: se ajustan los parámetros y el agente regenera la rúbrica. */
type Props = {
  activity: StoredActivity & { rubricParams: NonNullable<StoredActivity["rubricParams"]> }; limits: WizardLimits; suggested: Discount[];
  type?: ActivityTypeOption;
};

export function RubricRegenerate({ activity, limits, suggested, type }: Props) {
  const router = useRouter();
  const weighted = Boolean(type?.pideCantidadPreguntas);
  // En una prueba los puntos ya están impresos: sus pesos quedan fijos y solo se regeneran los descriptores.
  const locked = EXAM_TYPES.includes(type?.id ?? "");
  const [draft, setDraft] = useState<WizardDraft>(() => draftFromActivity(activity));
  const [initial] = useState(() => JSON.stringify(toRubricParams(draft, weighted)));
  const changed = JSON.stringify(toRubricParams(draft, weighted)) !== initial;
  const labels = activity.document.entregable?.secciones.map((section, at) => `Pregunta ${at + 1}: ${section.titulo}`);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const update = useCallback((patch: Partial<WizardDraft>) => setDraft((current) => ({ ...current, ...patch })), []);
  const viewUrl = `/courses/${activity.courseId}/activities/${activity.id}`;

  async function regenerate() {
    const message = stepError("rubric", draft, type, limits);
    setError(message);
    if (message) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/activities/${activity.id}/rubric`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rubric: toRubricParams(draft, weighted) }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof body.error === "string" ? body.error : "No se pudo regenerar la rúbrica.");
      router.push(viewUrl);
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No se pudo regenerar la rúbrica.");
      setBusy(false);
    }
  }

  return <div className="activity-card">
    <RubricStep draft={draft} update={update} limits={limits} type={type} labels={labels} locked={locked} />
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="wizard-actions">
      <Link className="button secondary" href={viewUrl}>Cancelar</Link>
      <button className="button primary" onClick={regenerate} disabled={busy || !changed} title={changed ? undefined : "Cambia algún parámetro para regenerar la rúbrica"}>{busy ? "Regenerando…" : "Regenerar rúbrica"}</button>
    </div>
    {busy && <div className="generation-status" role="status">
      <div className="loading-track"><span /></div>
      <span>El Agente de Rúbricas está construyendo la nueva rúbrica para esta actividad. La actividad no cambia.</span>
    </div>}
  </div>;
}
