import { describe, expect, it } from "vitest";
import type { Cronograma, SesionCronograma } from "@/types/cronograma";
import { cancelarSesion } from "./cancelarSesion";
import { fusionarEdiciones } from "./fusionarEdiciones";

const sesion = (id: string, fecha: string, contenido: string, editadoManual = false): SesionCronograma => ({
  id, fecha, bloque: { tipo: "catedra", dia: 2, inicio: "10:00", fin: "11:00", sala: null },
  contenido, contenidoOrden: contenido ? Number(contenido.at(-1)) : null, estado: "programada", motivo: null, editadoManual,
});
const cronograma = (): Cronograma => ({
  id: "cron", seccion: "CIT3000_CA02", periodo: "2026-2", version: 1, generadoEn: "2026-08-01",
  semanas: [{ semana: 1, lunes: "2026-08-03", sesiones: [sesion("a", "2026-08-04", "Tema 1"), sesion("b", "2026-08-11", "Tema 2", true), sesion("c", "2026-08-18", "Tema 3"), sesion("d", "2026-08-25", "Tema 4")], ayudantia: "", evalIndividuales: "", evalGrupales: "", laboratorios: "", observaciones: "", especial: null, camposEditados: [] }],
});

describe("cancelarSesion", () => {
  it("cancela y desplaza contenidos a sesiones siguientes sin pisar las editadas", () => {
    const resultado = cancelarSesion(cronograma(), "a", "Feriado", { correrContenidos: true });
    const [a, b, c, d] = resultado.semanas[0].sesiones;
    expect(a).toMatchObject({ estado: "cancelada", motivo: "Feriado" });
    expect(b.contenido).toBe("Tema 2");
    expect(c.contenido).toBe("Tema 1");
    expect(d.contenido).toBe("Tema 3");
    expect(c.editadoManual).toBe(false);
  });

  it("no desplaza contenidos cuando correrContenidos es false", () => {
    const resultado = cancelarSesion(cronograma(), "a", "Suspensión", { correrContenidos: false });
    expect(resultado.semanas[0].sesiones.map((s) => s.contenido)).toEqual(["Tema 1", "Tema 2", "Tema 3", "Tema 4"]);
  });

  it("conserva la cancelación al fusionar con un cronograma nuevo", () => {
    const anterior = cancelarSesion(cronograma(), "a", "Feriado oficial", { correrContenidos: false });
    const nuevo = cronograma();
    const resultado = fusionarEdiciones(nuevo, anterior);
    expect(resultado.semanas[0].sesiones[0]).toMatchObject({
      estado: "cancelada", motivo: "Feriado oficial", editadoManual: true,
    });
  });

  it("desplaza desde una sesión editada sin repetir los temas posteriores", () => {
    const cron = cronograma();
    cron.semanas[0].sesiones[0].editadoManual = true;
    cron.semanas[0].sesiones[1].editadoManual = false;
    const resultado = cancelarSesion(cron, "a", "Cambio docente", { correrContenidos: true });
    const [a, b, c, d] = resultado.semanas[0].sesiones;
    expect(a).toMatchObject({ estado: "cancelada", editadoManual: true });
    expect([b.contenido, c.contenido, d.contenido]).toEqual(["Tema 1", "Tema 2", "Tema 3"]);
  });

  it("no cambia el cronograma al cancelar una sesión sin_clases", () => {
    const cron = cronograma();
    cron.semanas[0].sesiones[0].estado = "sin_clases";
    const resultado = cancelarSesion(cron, "a", "Feriado", { correrContenidos: true });
    expect(resultado).toBe(cron);
  });
});
