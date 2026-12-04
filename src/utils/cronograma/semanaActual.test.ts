import { describe, expect, it } from "vitest";
import type { Cronograma } from "@/types/cronograma";
import { semanaActual } from "./semanaActual";

const cronograma: Cronograma = {
  id: "cron", seccion: "CIT3000_CA02", periodo: "2026-2", version: 1, generadoEn: "2026-08-01",
  semanas: [
    { semana: 1, lunes: "2026-08-03", sesiones: [], ayudantia: "", evalIndividuales: "", evalGrupales: "", laboratorios: "", observaciones: "", especial: null, camposEditados: [] },
    { semana: 2, lunes: "2026-08-10", sesiones: [], ayudantia: "", evalIndividuales: "", evalGrupales: "", laboratorios: "", observaciones: "", especial: null, camposEditados: [] },
  ],
};

describe("semanaActual", () => {
  it("devuelve 0 antes, semana correspondiente durante y última semana después del periodo", () => {
    expect(semanaActual(cronograma, "2026-08-02")).toBe(0);
    expect(semanaActual(cronograma, "2026-08-06")).toBe(1);
    expect(semanaActual(cronograma, "2026-08-12")).toBe(2);
    expect(semanaActual(cronograma, "2026-09-01")).toBe(2);
  });

  it("devuelve 0 cuando el cronograma no tiene semanas", () => {
    expect(semanaActual({ ...cronograma, semanas: [] }, "2026-08-03")).toBe(0);
  });
});
