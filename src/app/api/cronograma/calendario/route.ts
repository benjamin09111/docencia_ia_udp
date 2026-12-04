import { NextRequest } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/server/auth";
import { jsonSinCache, respuestaDeError } from "@/lib/server/gestionAcceso";
import { listarEventosCalendario } from "@/services/cronograma/calendarioRepository";

const consultaSchema = z.object({
  periodo: z.string().regex(/^\d{4}-[12]$/),
  codigoAsignatura: z.string().regex(/^[A-Z]{3}\d{4}$/).optional(),
});

export async function GET(req: NextRequest) {
  const session = await getSession(req);
  if (!session) return jsonSinCache({ error: "Sesión requerida." }, 401);

  const parsed = consultaSchema.safeParse({
    periodo: req.nextUrl.searchParams.get("periodo"),
    codigoAsignatura: req.nextUrl.searchParams.get("codigoAsignatura") ?? undefined,
  });
  if (!parsed.success) return jsonSinCache({ error: "Consulta de calendario inválida." }, 400);

  try {
    const eventos = await listarEventosCalendario(parsed.data.periodo, parsed.data.codigoAsignatura);
    return jsonSinCache({ eventos });
  } catch (error) {
    return respuestaDeError(error, "GET /api/cronograma/calendario");
  }
}
