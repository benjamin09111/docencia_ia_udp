"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import type { Discount, StoredActivity, WizardLimits } from "../shared/activityTypes";
import { RubricStep } from "./RubricStep";
import { emptyDraft, stepError, toRubricParams, type WizardDraft } from "./wizardState";

/** Edición = reutilizar el último paso del wizard: se ajustan los parámetros y el agente regenera la rúbrica. */
type Props = { activity: StoredActivity & { rubricParams: NonNullable<StoredActivity["rubricParams"]> }; limits: WizardLimits; suggested: Discount[] };

export function RubricRegenerate({ activity, limits, suggested }: Props) {
  const router = useRouter();
  const params = activity.rubricParams;
  const [draft, setDraft] = useState<WizardDraft>({
    ...emptyDraft,
    scale: params.scale, totalPoints: String(params.totalPoints), passPercent: params.passPercent === null ? "" : String(params.passPercent),
    criteriaCount: params.criteriaCount === null ? "" : String(params.criteriaCount), levelCount: params.levelCount === null ? "" : String(params.levelCount),
    guidance: params.guidance, discounts: params.discounts, discountsEnabled: params.discountsEnabled ?? Boolean(params.discounts.length),
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const update = useCallback((patch: Partial<WizardDraft>) => setDraft((current) => ({ ...current, ...patch })), []);
  const viewUrl = `/courses/${activity.courseId}/activities/${activity.id}`;

  async function regenerate() {
    const message = stepError("rubric", draft);
    setError(message);
    if (message) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/activities/${activity.id}/rubric`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rubric: toRubricParams(draft) }),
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
    <RubricStep draft={draft} update={update} limits={limits} />
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="wizard-actions">
      <Link className="button secondary" href={viewUrl}>Cancelar</Link>
      <button className="button primary" onClick={regenerate} disabled={busy}>{busy ? "Regenerando…" : "Regenerar rúbrica"}</button>
    </div>
    {busy && <div className="generation-status" role="status">
      <div className="loading-track"><span /></div>
      <span>El Agente de Rúbricas está construyendo la nueva rúbrica para esta actividad. La actividad no cambia.</span>
    </div>}
  </div>;
}
