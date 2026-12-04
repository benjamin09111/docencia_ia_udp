import { describe, expect, it, vi } from "vitest";
import { extraerContenidosConIa, parsearRespuestaContenidos } from "./extraerContenidos";

const PROMPTS = { sistema: "Extrae unidades.", corregir: "Corrige: {{errores}}" };
const VALIDA = JSON.stringify({ unidades: [{ nombre: "Unidad 1", temas: [
  { titulo: "Introducción", sesiones_estimadas: 2 },
] }] });

describe("parsearRespuestaContenidos", () => {
  it("aplana las unidades preservando orden, títulos y sesiones", () => {
    expect(parsearRespuestaContenidos(VALIDA)).toEqual({ ok: true, contenidos: [
      { orden: 1, unidad: "Unidad 1", tema: "Introducción", sesionesEstimadas: 2 },
    ] });
  });

  it("rechaza JSON mal formado y campos o valores inválidos", () => {
    expect(parsearRespuestaContenidos("no json").ok).toBe(false);
    expect(parsearRespuestaContenidos(JSON.stringify({ unidades: [{ nombre: "U", temas: [
      { titulo: "T", sesiones_estimadas: 0 },
    ] }] })).ok).toBe(false);
  });
});

describe("extraerContenidosConIa", () => {
  it("reintenta una respuesta inválida con el prompt de corrección y parsea la siguiente", async () => {
    const cliente = vi.fn()
      .mockResolvedValueOnce('{"unidades":[],"campo_no_permitido":true}')
      .mockResolvedValueOnce(VALIDA);
    const resultado = await extraerContenidosConIa("Temario", cliente, PROMPTS);
    expect(resultado.fuente).toBe("ia");
    if (resultado.fuente === "ia") expect(resultado.contenidos[0].tema).toBe("Introducción");
    expect(cliente).toHaveBeenCalledTimes(2);
    expect(cliente.mock.calls[1][0][3].content).toContain("Corrige:");
  });
});
