import type { EventoCalendario, SemanaCronograma } from "@/types/cronograma";

export interface EvaluacionFechada {
  fecha: string;
  nombre: string;
  tipo: string;
}

const sumarDias = (fecha: string, dias: number): string => {
  const date = new Date(`${fecha}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + dias);
  return date.toISOString().slice(0, 10);
};

export function marcarEvaluaciones(
  semanas: SemanaCronograma[],
  eventos: EventoCalendario[],
  evaluaciones: EvaluacionFechada[],
): SemanaCronograma[] {
  return semanas.map((semana) => {
    const domingo = sumarDias(semana.lunes, 6);
    const eventosSemana = eventos.filter((evento) => evento.desde <= domingo && evento.hasta >= semana.lunes);
    const receso = eventosSemana.find((evento) => evento.tipo === "receso");
    const solemne = eventosSemana.find((evento) => evento.tipo === "semana_solemnes" || evento.tipo === "solemne");
    const examenes = eventosSemana.find((evento) => evento.tipo === "examenes");
    const especial = receso
      ? { tipo: "receso" as const, texto: receso.titulo, aproximada: receso.aproximada }
      : solemne
        ? { tipo: /solemne\s*2|segunda/i.test(`${solemne.id} ${solemne.titulo}`) ? "solemne2" as const : "solemne1" as const, texto: solemne.titulo, aproximada: solemne.aproximada }
        : examenes
          ? { tipo: "examenes" as const, texto: examenes.titulo, aproximada: examenes.aproximada }
          : null;
    const evals = evaluaciones.filter((evaluacion) => evaluacion.fecha >= semana.lunes && evaluacion.fecha <= domingo);
    return {
      ...semana,
      especial,
      evalIndividuales: [...new Set([semana.evalIndividuales, ...evals.filter((e) => e.tipo !== "grupal" && e.tipo !== "laboratorio").map((e) => e.nombre)].filter(Boolean))].join("\n"),
      evalGrupales: [...new Set([semana.evalGrupales, ...evals.filter((e) => e.tipo === "grupal").map((e) => e.nombre)].filter(Boolean))].join("\n"),
      laboratorios: [...new Set([semana.laboratorios, ...evals.filter((e) => e.tipo === "laboratorio").map((e) => e.nombre)].filter(Boolean))].join("\n"),
    };
  });
}
