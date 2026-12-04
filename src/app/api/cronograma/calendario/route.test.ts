import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getSession } from "@/lib/server/auth";
import { listarEventosCalendario } from "@/services/cronograma/calendarioRepository";
import { GET } from "./route";

vi.mock("@/lib/server/auth", () => ({ getSession: vi.fn() }));
vi.mock("@/services/cronograma/calendarioRepository", () => ({ listarEventosCalendario: vi.fn() }));

const sessionMock = vi.mocked(getSession);
const listarMock = vi.mocked(listarEventosCalendario);
const request = (query = "periodo=2026-2") =>
  new NextRequest(`http://localhost/api/cronograma/calendario?${query}`);

describe("GET /api/cronograma/calendario", () => {
  beforeEach(() => vi.clearAllMocks());

  it("responde 401 si no hay sesión", async () => {
    sessionMock.mockResolvedValue(null);
    const response = await GET(request());
    expect(response.status).toBe(401);
    expect(listarMock).not.toHaveBeenCalled();
  });

  it("consulta el periodo solicitado para una sesión de estudiante", async () => {
    sessionMock.mockResolvedValue({ role: "estudiante", userId: "alumno-1", jti: "jti", iat: 1, exp: 2, idleExp: 2 });
    listarMock.mockResolvedValue([]);
    const response = await GET(request("periodo=2026-2&codigoAsignatura=CIT3000"));
    expect(response.status).toBe(200);
    expect(listarMock).toHaveBeenCalledWith("2026-2", "CIT3000");
  });

  it("rechaza parámetros de consulta inválidos", async () => {
    sessionMock.mockResolvedValue({ role: "docente", userId: "docente-1", jti: "jti", iat: 1, exp: 2, idleExp: 2 });
    const response = await GET(request("periodo=2026-3"));
    expect(response.status).toBe(400);
    expect(listarMock).not.toHaveBeenCalled();
  });
});
