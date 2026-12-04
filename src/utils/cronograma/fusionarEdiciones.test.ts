import { describe, expect, it } from "vitest";
import type { Cronograma, SemanaCronograma } from "@/types/cronograma";
import { fusionarEdiciones } from "./fusionarEdiciones";

const semana = (sesiones: SemanaCronograma["sesiones"], observaciones: string, camposEditados: string[] = []): SemanaCronograma => ({
  semana: 1, lunes: "2026-08-03", sesiones, ayudantia: "", evalIndividuales: "", evalGrupales: "",
  laboratorios: "", observaciones, especial: null, camposEditados,
});
const cron = (s: SemanaCronograma): Cronograma => ({ id: "cron", seccion: "CIT3000_CA02", periodo: "2026-2", version: 2, generadoEn: "2026-08-01", semanas: [s] });
const celda = (contenido: string, editadoManual: boolean) => ({
  id: "sesion-1", fecha: "2026-08-04", bloque: { tipo: "catedra" as const, dia: 2 as const, inicio: "10:00", fin: "11:00", sala: null },
  contenido, contenidoOrden: 1, estado: "programada" as const, motivo: null, editadoManual,
});

describe("fusionarEdiciones", () => {
  it("conserva sesiones editadas manualmente y campos marcados", () => {
    const nuevo = cron(semana([celda("Sugerencia nueva", false)], "Generada", []));
    const anterior = cron(semana([celda("Texto del profesor", true)], "Nota del profesor", ["observaciones"]));
    const fusionado = fusionarEdiciones(nuevo, anterior).semanas[0];
    expect(fusionado.sesiones[0].contenido).toBe("Texto del profesor");
    expect(fusionado.sesiones[0].editadoManual).toBe(true);
    expect(fusionado.observaciones).toBe("Nota del profesor");
    expect(fusionado.camposEditados).toContain("observaciones");
  });

  it("conserva las celdas editadas aunque el campo semanal no haya cambiado", () => {
    const fusionado = fusionarEdiciones(cron(semana([], "Nuevo")), cron(semana([], "Viejo", ["observaciones"])));
    expect(fusionado.semanas[0].observaciones).toBe("Viejo");
  });
});
