import type { Cronograma } from "@/types/cronograma";

export function semanaActual(cron: Cronograma, hoy: string): number {
  if (cron.semanas.length === 0) return 0;
  const semanas = [...cron.semanas].sort((a, b) => a.lunes.localeCompare(b.lunes));
  if (hoy < semanas[0].lunes) return 0;
  for (const semana of semanas) {
    const domingo = new Date(`${semana.lunes}T00:00:00Z`);
    domingo.setUTCDate(domingo.getUTCDate() + 6);
    if (hoy <= domingo.toISOString().slice(0, 10)) return semana.semana;
  }
  return semanas.at(-1)!.semana;
}
