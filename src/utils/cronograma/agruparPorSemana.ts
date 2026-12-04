import type { EventoCalendario, SesionCronograma, SemanaCronograma } from "@/types/cronograma";
import { marcarEvaluaciones } from "./marcarEvaluaciones";

const sumarDias = (fecha: string, dias: number): string => {
  const date = new Date(`${fecha}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + dias);
  return date.toISOString().slice(0, 10);
};

const lunesDe = (fecha: string): string => {
  const day = new Date(`${fecha}T00:00:00Z`).getUTCDay() || 7;
  return sumarDias(fecha, 1 - day);
};

export function agruparPorSemana(sesiones: SesionCronograma[], eventos: EventoCalendario[]): SemanaCronograma[] {
  const inicio = eventos.find((evento) => evento.tipo === "inicio_clases")?.desde ?? sesiones.map((s) => s.fecha).sort()[0];
  const fin = eventos.find((evento) => evento.tipo === "fin_clases")?.hasta ?? sesiones.map((s) => s.fecha).sort().at(-1);
  if (!inicio || !fin || inicio > fin) return [];

  const primeraSemana = lunesDe(inicio);
  const ultimaSemana = lunesDe(fin);
  const semanas: SemanaCronograma[] = [];
  for (let lunes = primeraSemana, semana = 1; lunes <= ultimaSemana; lunes = sumarDias(lunes, 7), semana += 1) {
    semanas.push({
      semana,
      lunes,
      sesiones: sesiones.filter((sesion) => lunesDe(sesion.fecha) === lunes),
      ayudantia: "",
      evalIndividuales: "",
      evalGrupales: "",
      laboratorios: "",
      observaciones: "",
      especial: null,
      camposEditados: [],
    });
  }
  return marcarEvaluaciones(semanas, eventos, []);
}
