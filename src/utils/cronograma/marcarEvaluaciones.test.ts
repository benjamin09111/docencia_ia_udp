import { describe, expect, it } from "vitest";
import type { SemanaCronograma } from "@/types/cronograma";
import { marcarEvaluaciones } from "./marcarEvaluaciones";
import { eventosPeriodo2026_2 } from "./__fixtures__/periodo-2026-2";

const semana = (lunes: string): SemanaCronograma => ({
  semana: 1, lunes, sesiones: [], ayudantia: "", evalIndividuales: "", evalGrupales: "",
  laboratorios: "", observaciones: "", especial: null, camposEditados: [],
});

describe("marcarEvaluaciones", () => {
  it("marca solemnes aproximadas y clasifica evaluaciones por columna", () => {
    const resultado = marcarEvaluaciones(
      [semana("2026-10-19")], eventosPeriodo2026_2,
      [
        { fecha: "2026-10-20", nombre: "Solemne 1", tipo: "individual" },
        { fecha: "2026-10-21", nombre: "Proyecto", tipo: "grupal" },
        { fecha: "2026-10-22", nombre: "Lab 1", tipo: "laboratorio" },
      ],
    )[0];
    expect(resultado.especial).toEqual({ tipo: "solemne1", texto: "Semana de solemnes", aproximada: true });
    expect(resultado.evalIndividuales).toBe("Solemne 1");
    expect(resultado.evalGrupales).toBe("Proyecto");
    expect(resultado.laboratorios).toBe("Lab 1");
  });

  it("marca una semana de receso como fila especial", () => {
    expect(marcarEvaluaciones([semana("2026-09-14")], eventosPeriodo2026_2, [])[0].especial?.tipo).toBe("receso");
  });
});
