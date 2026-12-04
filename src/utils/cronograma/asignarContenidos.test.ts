import { describe, expect, it } from "vitest";
import type { ContenidoPrograma, SesionCronograma } from "@/types/cronograma";
import { asignarContenidos } from "./asignarContenidos";

const sesion = (id: string, estado: SesionCronograma["estado"] = "programada"): SesionCronograma => ({
  id, fecha: "2026-08-04", bloque: { tipo: "catedra", dia: 2, inicio: "10:00", fin: "11:00", sala: null },
  contenido: "", contenidoOrden: null, estado, motivo: null, editadoManual: false,
});
const contenido = (orden: number, tema: string, sesionesEstimadas: number): ContenidoPrograma => ({
  orden, unidad: "Unidad 1", tema, sesionesEstimadas,
});

describe("asignarContenidos", () => {
  it("asigna en orden y salta sesiones sin_clases para continuar el contenido", () => {
    const resultado = asignarContenidos([sesion("1"), sesion("2", "sin_clases"), sesion("3")], [contenido(1, "Tema A", 2)]);
    expect(resultado.sesiones.map(({ contenido: texto }) => texto)).toEqual(["Unidad 1: Tema A", "", "Unidad 1: Tema A"]);
  });

  it("avisa cuando hay más contenidos que sesiones disponibles", () => {
    const resultado = asignarContenidos([sesion("1")], [contenido(1, "A", 2), contenido(2, "B", 1)]);
    expect(resultado.avisos).toEqual(["Faltan 2 sesiones para cubrir todos los contenidos."]);
  });

  it("deja las sesiones sobrantes como repaso por definir", () => {
    const resultado = asignarContenidos([sesion("1"), sesion("2")], [contenido(1, "A", 1)]);
    expect(resultado.sesiones[1].contenido).toBe("Repaso / por definir");
    expect(resultado.avisos).toEqual([]);
  });
});
