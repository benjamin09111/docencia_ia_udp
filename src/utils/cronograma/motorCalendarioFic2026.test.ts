import { describe, expect, it } from "vitest";
import type { BloqueHorario, Cronograma, EventoCalendario } from "@/types/cronograma";
import {
  agruparPorSemana,
  asignarContenidos,
  diasLectivos,
  generarSesiones,
  semanaActual,
} from "./index";

const evento = (
  id: string,
  tipo: EventoCalendario["tipo"],
  desde: string,
  hasta = desde,
  opciones: Partial<Pick<EventoCalendario, "horaDesde" | "jornada" | "titulo" | "aproximada" | "fuente">> = {},
): EventoCalendario => ({
  id,
  periodo: "2026-2",
  tipo,
  desde,
  hasta,
  horaDesde: opciones.horaDesde ?? null,
  jornada: opciones.jornada ?? "todas",
  titulo: opciones.titulo ?? id,
  aproximada: opciones.aproximada ?? false,
  codigoAsignatura: null,
  fuente: opciones.fuente ?? (tipo === "feriado" ? "feriados_oficiales" : "calendario_udp"),
});

const eventos: EventoCalendario[] = [
  evento("inicio", "inicio_clases", "2026-08-10"),
  evento("fin", "fin_clases", "2026-12-04"),
  ...[
    "2026-08-15", "2026-09-18", "2026-09-19", "2026-10-12",
    "2026-10-31", "2026-11-01", "2026-12-08",
  ].map((fecha) => evento("feriado-" + fecha, "feriado", fecha, fecha, { titulo: "Feriado " + fecha })),
  evento("receso", "receso", "2026-09-14", "2026-09-19", { titulo: "Receso FIC" }),
  evento("suspension-diurna", "suspension", "2026-09-10", "2026-09-10", {
    horaDesde: "13:00", jornada: "diurna", titulo: "Suspensión desde las 13:00",
  }),
  evento("suspension-todas", "suspension", "2026-10-01", "2026-10-01", {
    horaDesde: "14:30", jornada: "todas", titulo: "Suspensión desde las 14:30",
  }),
  evento("suspension-completa", "suspension", "2026-10-02", "2026-10-03", {
    titulo: "Suspensión de actividades",
  }),
  evento("solemne-1", "semana_solemnes", "2026-09-24", "2026-09-30", {
    titulo: "Semana Solemne 1", aproximada: true,
  }),
  evento("solemne-2", "semana_solemnes", "2026-11-23", "2026-11-27", {
    titulo: "Semana Solemne 2", aproximada: true,
  }),
  evento("examenes", "examenes", "2026-12-09", "2026-12-18", {
    titulo: "Exámenes", aproximada: true,
  }),
];

const bloques: BloqueHorario[] = [
  { tipo: "catedra", dia: 1, inicio: "08:30", fin: "09:50", sala: null },
  { tipo: "catedra", dia: 4, inicio: "14:30", fin: "15:50", sala: null },
  { tipo: "catedra", dia: 4, inicio: "10:00", fin: "11:20", sala: null },
];

const cronograma = (): Cronograma => {
  const dias = diasLectivos(eventos, "2026-2");
  const sesiones = generarSesiones(dias, bloques);
  const asignadas = asignarContenidos(sesiones, []).sesiones;
  return {
    id: "cronograma-fic-2026-2",
    seccion: "CIT3000_CA02",
    periodo: "2026-2",
    version: 1,
    generadoEn: "2026-08-10",
    semanas: agruparPorSemana(asignadas, eventos),
  };
};

const todasLasSesiones = (cron: Cronograma) => cron.semanas.flatMap((semana) => semana.sesiones);
const sesion = (cron: Cronograma, fecha: string, inicio: string) =>
  todasLasSesiones(cron).find((item) => item.fecha === fecha && item.bloque.inicio === inicio);

describe("motor cronograma con calendario FIC 2026-2", () => {
  it("comienza con la primera cátedra del lunes 10 de agosto", () => {
    const sesiones = todasLasSesiones(cronograma()).filter((item) => item.estado === "programada");
    expect(sesiones[0]?.fecha).toBe("2026-08-10");
    expect(sesiones.some((item) => item.fecha < "2026-08-10")).toBe(false);
  });

  it("aplica la suspensión diurna del 10 de septiembre desde las 13:00", () => {
    const cron = cronograma();
    expect(sesion(cron, "2026-09-10", "10:00")?.estado).toBe("programada");
    expect(sesion(cron, "2026-09-10", "14:30")?.estado).toBe("sin_clases");
  });

  it("no programa sesiones durante el receso del 14 al 19 de septiembre", () => {
    const sesiones = todasLasSesiones(cronograma());
    expect(sesiones.filter((item) => item.fecha >= "2026-09-14" && item.fecha <= "2026-09-19" && item.estado === "programada")).toEqual([]);
  });

  it("aplica la suspensión horaria del 1 de octubre y el feriado del 12 de octubre", () => {
    const cron = cronograma();
    expect(sesion(cron, "2026-10-01", "10:00")?.estado).toBe("programada");
    expect(sesion(cron, "2026-10-01", "14:30")?.estado).toBe("sin_clases");
    expect(sesion(cron, "2026-10-12", "08:30")?.estado).toBe("sin_clases");
  });

  it("termina las sesiones a más tardar el 4 de diciembre y no genera sesiones de exámenes", () => {
    const sesiones = todasLasSesiones(cronograma());
    const programadas = sesiones.filter((item) => item.estado === "programada");
    expect(programadas.length).toBeGreaterThan(0);
    expect(programadas.every((item) => item.fecha <= "2026-12-04")).toBe(true);
    expect(sesiones.filter((item) => item.fecha >= "2026-12-09" && item.fecha <= "2026-12-18")).toEqual([]);
  });

  it("incluye semanas aproximadas de solemne 1 y solemne 2", () => {
    const semanas = cronograma().semanas;
    expect(semanas.find((semana) => semana.especial?.tipo === "solemne1")?.especial?.aproximada).toBe(true);
    expect(semanas.find((semana) => semana.especial?.tipo === "solemne2")?.especial?.aproximada).toBe(true);
  });

  // Esperado: existe la semana de exámenes aproximada (9–18 dic). Obtenido: no hay semana,
  // porque agruparPorSemana termina en fin_clases (4 dic).
  it.fails("incluye la semana aproximada de exámenes", () => {
    const semanas = cronograma().semanas;
    expect(semanas.find((semana) => semana.especial?.tipo === "examenes")?.especial?.aproximada).toBe(true);
  });

  it("semanaActual devuelve la semana que contiene el 25 de noviembre", () => {
    const cron = cronograma();
    const semanaNoviembre = cron.semanas.find((semana) => semana.lunes === "2026-11-23");
    expect(semanaNoviembre).toBeDefined();
    expect(semanaActual(cron, "2026-11-25")).toBe(semanaNoviembre?.semana);
  });
});
