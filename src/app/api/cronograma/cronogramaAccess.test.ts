import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const { requireRoleMock, guardarContenidosMock } = vi.hoisted(() => ({
  requireRoleMock: vi.fn(),
  guardarContenidosMock: vi.fn(),
}));
vi.mock("@/lib/server/auth", () => ({ requireRole: requireRoleMock }));
vi.mock("@/services/cronograma/contenidosRepository", () => ({
  guardarContenidos: guardarContenidosMock,
  obtenerContenidos: vi.fn(),
}));

import { PUT as putHorario } from "./horarios/[seccion]/route";
import { PUT as putContenidos } from "./contenidos/[seccion]/route";
import { POST as extraerContenidos } from "./contenidos/extraer/route";

describe("permisos y modo borrador del cronograma", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    requireRoleMock.mockReset();
    guardarContenidosMock.mockReset();
  });

  it("responde 403 cuando un docente intenta guardar horarios", async () => {
    requireRoleMock.mockImplementation(async (_req, roles: string[]) => roles.includes("docente")
      ? { session: { role: "docente", userId: "docente-demo" } }
      : { response: NextResponse.json({ error: "No autorizado." }, { status: 403 }) });
    const req = new NextRequest("https://example.test/api/cronograma/horarios/CIT3000_CA02", {
      method: "PUT",
      headers: { origin: "https://example.test", "content-type": "application/json" },
      body: JSON.stringify({ bloques: [] }),
    });
    const res = await putHorario(req, { params: Promise.resolve({ seccion: "CIT3000_CA02" }) });
    expect(res.status).toBe(403);
  });

  it("responde 403 y no guarda contenidos cuando un docente intenta modificar una sección", async () => {
    requireRoleMock.mockImplementation(async (_req, roles: string[]) => roles.includes("docente")
      ? { session: { role: "docente", userId: "docente-demo" } }
      : { response: NextResponse.json({ error: "No autorizado." }, { status: 403 }) });
    const req = new NextRequest("https://example.test/api/cronograma/contenidos/CIT3000_CA02", {
      method: "PUT",
      headers: { origin: "https://example.test", "content-type": "application/json" },
      body: JSON.stringify({ contenidos: [{ orden: 1, unidad: "U", tema: "T", sesionesEstimadas: 1 }] }),
    });
    const res = await putContenidos(req, { params: Promise.resolve({ seccion: "CIT3000_CA02" }) });
    expect(res.status).toBe(403);
    expect(guardarContenidosMock).not.toHaveBeenCalled();
  });

  it("devuelve un borrador vacío con motivo si la IA está deshabilitada", async () => {
    vi.stubEnv("AI_EXTERNAL_PROCESSING_ENABLED", "false");
    requireRoleMock.mockResolvedValue({ session: { role: "docente", userId: "docente-demo" } });
    const form = new FormData();
    form.set("programa", new File(["%PDF-1.7"], "programa.pdf", { type: "application/pdf" }));
    const req = new NextRequest("https://example.test/api/cronograma/contenidos/extraer", {
      method: "POST", headers: { origin: "https://example.test" }, body: form,
    });
    const res = await extraerContenidos(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ fuente: "vacio", contenidos: [], motivo: expect.any(String) });
  });
});
