import { describe, expect, it } from "vitest";
import { diasLectivos } from "./diasLectivos";
import { eventosPeriodo2026_2 } from "./__fixtures__/periodo-2026-2";

describe("diasLectivos", () => {
  it("incluye días entre inicio y fin y asocia eventos sin incluir domingos", () => {
    const dias = diasLectivos(eventosPeriodo2026_2, "2026-2");
    expect(dias[0].fecha).toBe("2026-08-03");
    expect(dias.at(-1)?.fecha).toBe("2026-12-04");
    expect(dias.every((dia) => dia.diaSemana !== 7)).toBe(true);
    expect(dias.find((dia) => dia.fecha === "2026-09-14")?.eventos[0].tipo).toBe("receso");
    expect(dias.find((dia) => dia.fecha === "2026-10-06")?.eventos[0].horaDesde).toBe("13:00");
  });

  it("devuelve lista vacía si faltan límites válidos del periodo", () => {
    expect(diasLectivos([], "2026-2")).toEqual([]);
    expect(diasLectivos([{ ...eventosPeriodo2026_2[0], desde: "2026-02-30" }], "2026-2")).toEqual([]);
  });
});
