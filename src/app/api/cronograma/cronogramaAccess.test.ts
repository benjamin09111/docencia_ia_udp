import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const { requireRoleMock } = vi.hoisted(() => ({ requireRoleMock: vi.fn() }));
vi.mock("@/lib/server/auth", () => ({ requireRole: requireRoleMock }));

import { PUT as putHorario } from "./horarios/[seccion]/route";
import { POST as extraerContenidos } from "./contenidos/extraer/route";

describe("permisos y modo borrador del cronograma", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    requireRoleMock.mockReset();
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
