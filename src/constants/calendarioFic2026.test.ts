import { describe, expect, it } from "vitest";
import { CALENDARIO_FIC_2026_2 } from "./calendarioFic2026";

describe("CALENDARIO_FIC_2026_2", () => {
  it("marca solemnes y exámenes como aproximados", () => {
    const eventosAproximados = CALENDARIO_FIC_2026_2.filter(
      (evento) => evento.tipo === "semana_solemnes" || evento.tipo === "examenes",
    );

    expect(eventosAproximados).toHaveLength(3);
    expect(eventosAproximados.every((evento) => evento.aproximada)).toBe(true);
  });

  it("incluye una fecha de inicio y fin de clases, con el fin posterior", () => {
    const inicios = CALENDARIO_FIC_2026_2.filter((evento) => evento.tipo === "inicio_clases");
    const fines = CALENDARIO_FIC_2026_2.filter((evento) => evento.tipo === "fin_clases");

    expect(inicios).toHaveLength(1);
    expect(inicios[0]).toMatchObject({ desde: "2026-08-10", hasta: "2026-08-10" });
    expect(fines).toHaveLength(1);
    expect(fines[0]).toMatchObject({ desde: "2026-12-04", hasta: "2026-12-04" });
    expect(fines[0].desde.localeCompare(inicios[0].desde)).toBeGreaterThan(0);
  });
});
