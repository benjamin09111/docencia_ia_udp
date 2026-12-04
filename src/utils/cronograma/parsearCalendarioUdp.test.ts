import { describe, expect, it } from "vitest";
import { parsearCalendarioUdp } from "./parsearCalendarioUdp";

describe("parsearCalendarioUdp", () => {
  it("extrae inicio de clases del segundo semestre desde udp_2026.md", () => {
    const texto = `6 de agosto

DESTACADO

Escuelas de Pregrado

Inicio de clases segundo semestre estudiantes nuevos/as y antiguos/as, jornada diurna y vespertina.`;
    const [evento] = parsearCalendarioUdp(texto, "2026-2");
    expect(evento).toMatchObject({
      tipo: "inicio_clases", desde: "2026-08-06", hasta: "2026-08-06", periodo: "2026-2",
      titulo: "Inicio de clases segundo semestre estudiantes nuevos/as y antiguos/as, jornada diurna y vespertina.",
    });
  });

  it("extrae el receso de Fiestas Patrias", () => {
    const texto = `14 al 19 de septiembre

Universidad

Receso de Fiestas Patrias.`;
    const [evento] = parsearCalendarioUdp(texto, "2026-2");
    expect(evento).toMatchObject({ tipo: "receso", desde: "2026-09-14", hasta: "2026-09-19", titulo: "Receso de Fiestas Patrias." });
  });

  it("extrae un feriado explícito del calendario UDP", () => {
    const texto = `15 de agosto

Universidad

Feriado en Chile.`;
    const [evento] = parsearCalendarioUdp(texto, "2026-2");
    expect(evento).toMatchObject({ tipo: "feriado", desde: "2026-08-15", hasta: "2026-08-15" });
  });

  it("conserva la hora y jornada de una suspensión parcial", () => {
    const texto = `10 de septiembre

Universidad

Suspensión de docencia en carreras y programas de pregrado diurnos desde las 13:00 horas por actividades de fiestas patrias.`;
    const [evento] = parsearCalendarioUdp(texto, "2026-2");
    expect(evento).toMatchObject({
      tipo: "suspension", desde: "2026-09-10", hasta: "2026-09-10", horaDesde: "13:00", jornada: "diurna",
    });
  });

  it("marca jornada diurna cuando se mantienen las actividades vespertinas en línea", () => {
    const texto = `11 de septiembre

Universidad

Suspensión de las actividades presenciales a contar de las 17:30 hrs. Se mantienen las actividades académicas de posgrado y vespertino en línea.`;
    const [evento] = parsearCalendarioUdp(texto, "2026-2");
    expect(evento).toMatchObject({ tipo: "suspension", horaDesde: "17:30", jornada: "diurna" });
  });

  it("no inventa eventos de solemnes o exámenes ausentes en la fuente", () => {
    const eventos = parsearCalendarioUdp("Agosto\n\n16 de agosto\n\nUniversidad\n\nActividad institucional.", "2026-2");
    expect(eventos).toEqual([]);
  });
});
