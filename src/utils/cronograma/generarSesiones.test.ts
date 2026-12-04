import { describe, expect, it } from "vitest";
import { diasLectivos } from "./diasLectivos";
import { generarSesiones } from "./generarSesiones";
import { eventosPeriodo2026_2, seccionesPeriodo2026_2 } from "./__fixtures__/periodo-2026-2";

describe("generarSesiones", () => {
  it("genera sesiones por bloque y marca feriados como sin_clases", () => {
    const sesiones = generarSesiones(diasLectivos(eventosPeriodo2026_2, "2026-2"), seccionesPeriodo2026_2.CIT3000_CA02);
    const feriado = sesiones.find((sesion) => sesion.fecha === "2026-09-18");
    expect(feriado).toMatchObject({ estado: "sin_clases", motivo: "Receso de Fiestas Patrias" });
    expect(sesiones.find((sesion) => sesion.fecha === "2026-09-15")?.estado).toBe("sin_clases");
  });

  it("aplica suspensión parcial solo a bloques que empiezan a la hora indicada o después", () => {
    const dias = diasLectivos(eventosPeriodo2026_2, "2026-2");
    const bloques = [
      { tipo: "catedra" as const, dia: 2 as const, inicio: "11:00", fin: "12:00", sala: null },
      { tipo: "catedra" as const, dia: 2 as const, inicio: "13:00", fin: "14:00", sala: null },
      { tipo: "catedra" as const, dia: 2 as const, inicio: "14:00", fin: "15:00", sala: null },
    ];
    const sesiones = generarSesiones(dias, bloques).filter((sesion) => sesion.fecha === "2026-10-06");
    expect(sesiones.map(({ estado }) => estado)).toEqual(["programada", "sin_clases", "sin_clases"]);
  });

  it("no genera sesiones para bloques que no son de cátedra", () => {
    expect(generarSesiones([], [{ tipo: "ayudantia", dia: 2, inicio: "10:00", fin: "11:00", sala: null }])).toEqual([]);
  });
});
