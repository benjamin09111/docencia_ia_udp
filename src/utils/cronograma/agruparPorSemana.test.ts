import { describe, expect, it } from "vitest";
import { agruparPorSemana } from "./agruparPorSemana";
import { diasLectivos } from "./diasLectivos";
import { generarSesiones } from "./generarSesiones";
import { eventosPeriodo2026_2, seccionesPeriodo2026_2 } from "./__fixtures__/periodo-2026-2";

describe("agruparPorSemana", () => {
  it("crea semana especial para receso sin sesiones programadas", () => {
    const dias = diasLectivos(eventosPeriodo2026_2, "2026-2");
    const sesiones = generarSesiones(dias, seccionesPeriodo2026_2.CIT3000_CA02);
    const semana = agruparPorSemana(sesiones, eventosPeriodo2026_2).find((s) => s.lunes === "2026-09-14");
    expect(semana?.especial).toMatchObject({ tipo: "receso", aproximada: false });
    expect(semana?.sesiones.filter((s) => s.estado === "programada")).toHaveLength(0);
  });

  it("agrupa sesiones por lunes y numera semanas desde el inicio", () => {
    const semanas = agruparPorSemana(
      generarSesiones(diasLectivos(eventosPeriodo2026_2, "2026-2"), seccionesPeriodo2026_2.CIT3000_CA03),
      eventosPeriodo2026_2,
    );
    expect(semanas[0]).toMatchObject({ semana: 1, lunes: "2026-08-03" });
    expect(semanas.find((s) => s.lunes === "2026-08-03")?.sesiones).toHaveLength(1);
  });
});
