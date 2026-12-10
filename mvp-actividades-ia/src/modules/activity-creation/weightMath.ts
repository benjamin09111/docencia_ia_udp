import type { ExtraCriterion, HandoutSection } from "../shared/activityTypes";

/** Pesos de las preguntas en la rúbrica. Misma cuenta que agents/activities/weights.py: el servidor decide, aquí solo se muestra. */
export const MAX_ROWS = 12;
export const STEP = { nota: 0.5, decimas: 0.05 } as const;

export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export function evenWeights(count: number, total = 100): number[] {
  if (count < 1) return [];
  const base = Math.floor(total / count);
  return Array.from({ length: count }, (_, at) => base + (at < total - base * count ? 1 : 0));
}

/** Pesos de las preguntas dejando lugar a las filas extra ya agregadas (si no caben, se descartan). */
export function questionWeightsFor(count: number, extras: ExtraCriterion[]): { questionWeights: number[]; extraCriteria: ExtraCriterion[] } {
  const room = 100 - sum(extras.map((item) => item.peso));
  const fits = count > 0 && extras.length + count <= MAX_ROWS && room >= count;
  return { questionWeights: evenWeights(count, fits ? room : 100), extraCriteria: fits ? extras : [] };
}

/** Reparte `total` en múltiplos de `step` en proporción a `weights`, con suma exacta (método del mayor resto). */
export function allocate(weights: number[], total: number, step: number): number[] {
  const units = Math.round(total / step);
  const weightSum = sum(weights);
  if (!weights.length || weightSum <= 0 || units < weights.length) return weights.map(() => 0);
  const exact = weights.map((weight) => weight * units / weightSum);
  const given = exact.map((value) => Math.max(1, Math.floor(value)));
  while (sum(given) < units) given[given.reduce((best, _, at) => exact[at] - given[at] > exact[best] - given[best] ? at : best, 0)] += 1;
  while (sum(given) > units) {
    const candidates = given.map((value, at) => at).filter((at) => given[at] > 1);
    given[candidates.reduce((best, at) => given[at] - exact[at] > given[best] - exact[best] ? at : best, candidates[0])] -= 1;
  }
  return given.map((value) => Math.round(value * step * 100) / 100);
}

/** Pesos que reproducen los puntos ya impresos en una prueba; si no hay puntos, reparto parejo. */
export function weightsFromSections(sections: HandoutSection[]): number[] {
  const totals = sections.map((section) => sum((section.partes ?? []).map((part) => part.puntos)));
  return totals.length && totals.every((value) => value > 0) ? allocate(totals, 100, 1) : evenWeights(sections.length);
}

/** Texto de error de los pesos, o "" si están bien: cada fila pesa al menos 1 % y todo suma 100 %. */
export function weightsError(weights: number[], extras: ExtraCriterion[]): string {
  const all = [...weights, ...extras.map((item) => item.peso)];
  if (all.some((value) => !Number.isInteger(value) || value < 1 || value > 100)) return "Cada fila de la rúbrica debe pesar entre 1 % y 100 %.";
  if (extras.some((item) => item.nombre.trim().length < 2)) return "Ponle nombre a cada fila extra de la rúbrica.";
  const names = extras.map((item) => item.nombre.trim().toLowerCase());
  if (new Set(names).size !== names.length) return "Las filas extra de la rúbrica no pueden repetir el nombre.";
  return sum(all) === 100 ? "" : `Los pesos suman ${sum(all)} %: deben sumar exactamente 100 %.`;
}
