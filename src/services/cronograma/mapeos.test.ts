import { describe, expect, it } from "vitest";
import type { Cronograma, EventoCalendario, SemanaCronograma } from "@/types/cronograma";
import {
  aContenidoPrograma,
  aCronograma,
  aEventoCalendario,
  aSemanaCronograma,
  aSesionCronograma,
  contenidoProgramaAFila,
  cronogramaAFila,
  eventoCalendarioAFila,
  semanaCronogramaAFila,
  sesionCronogramaAFila,
} from "./mapeos";

describe("mapeos del cronograma", () => {
  it("convierte eventos y contenidos de ida y vuelta", () => {
    const evento: EventoCalendario = {
      id: "ev-1", periodo: "2026-2", tipo: "suspension", desde: "2026-09-03",
      hasta: "2026-09-03", horaDesde: "13:00", jornada: "todas", titulo: "Suspensión parcial",
      aproximada: false, codigoAsignatura: "CIT3000", fuente: "manual",
    };
    expect(aEventoCalendario(eventoCalendarioAFila(evento))).toEqual(evento);
    expect(aEventoCalendario({ ...eventoCalendarioAFila(evento), hora_desde: "13:00:00" })).toEqual(evento);

    const contenido = { orden: 2, unidad: "Unidad 1", tema: "Contratos", sesionesEstimadas: 3 };
    expect(aContenidoPrograma(contenidoProgramaAFila(contenido, "CIT3000_CA02"))).toEqual(contenido);
  });

  it("reconstruye cronograma, semanas y sesiones desde filas separadas", () => {
    const sesion = {
      id: "ses-1", fecha: "2026-08-04",
      bloque: { tipo: "catedra" as const, dia: 2 as const, inicio: "08:30", fin: "10:00", sala: "A1" },
      contenido: "Contratos", contenidoOrden: 1, estado: "programada" as const,
      motivo: null, editadoManual: true,
    };
    const semana: SemanaCronograma = {
      semana: 1, lunes: "2026-08-03", sesiones: [sesion], ayudantia: "", evalIndividuales: "",
      evalGrupales: "", laboratorios: "", observaciones: "", especial: null,
      camposEditados: ["observaciones"],
    };
    const cronograma: Cronograma = {
      id: "cron-1", seccion: "CIT3000_CA02", periodo: "2026-2", version: 1,
      generadoEn: "2026-07-01T12:00:00.000Z", semanas: [semana],
    };

    const filaCronograma = cronogramaAFila(cronograma, "docente-1");
    const filaSemana = semanaCronogramaAFila(semana, cronograma.id);
    const filaSesion = { id: sesion.id, ...sesionCronogramaAFila(sesion, "semana-1") };
    const semanaLeida = aSemanaCronograma(filaSemana, [aSesionCronograma(filaSesion)]);
    expect(aCronograma(filaCronograma, [semanaLeida])).toEqual(cronograma);
  });
});
