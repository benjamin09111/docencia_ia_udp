import type { EventoCalendario } from "@/types/cronograma";

// Fuente: calendario 2026-2 de FIC-UDP entregado por el profesor. Las solemnes quedan aproximadas hasta que el admin publique las fechas oficiales (F6).
export const CALENDARIO_FIC_2026_2: readonly EventoCalendario[] = [
  { id: "b0000001-0000-4000-8000-000000000001", periodo: "2026-2", tipo: "inicio_clases", desde: "2026-08-10", hasta: "2026-08-10", horaDesde: null, jornada: "todas", titulo: "Inicio de clases segundo semestre", aproximada: false, codigoAsignatura: null, fuente: "manual" },
  { id: "b0000002-0000-4000-8000-000000000002", periodo: "2026-2", tipo: "fin_clases", desde: "2026-12-04", hasta: "2026-12-04", horaDesde: null, jornada: "todas", titulo: "Último día de clases", aproximada: false, codigoAsignatura: null, fuente: "manual" },
  { id: "b0000003-0000-4000-8000-000000000003", periodo: "2026-2", tipo: "semana_solemnes", desde: "2026-09-24", hasta: "2026-09-30", horaDesde: null, jornada: "todas", titulo: "Solemnes 1", aproximada: true, codigoAsignatura: null, fuente: "manual" },
  { id: "b0000004-0000-4000-8000-000000000004", periodo: "2026-2", tipo: "semana_solemnes", desde: "2026-11-23", hasta: "2026-11-27", horaDesde: null, jornada: "todas", titulo: "Solemnes 2", aproximada: true, codigoAsignatura: null, fuente: "manual" },
  { id: "b0000005-0000-4000-8000-000000000005", periodo: "2026-2", tipo: "examenes", desde: "2026-12-09", hasta: "2026-12-18", horaDesde: null, jornada: "todas", titulo: "Exámenes (9, 11, 14, 16 y 18 de diciembre)", aproximada: true, codigoAsignatura: null, fuente: "manual" },
];
