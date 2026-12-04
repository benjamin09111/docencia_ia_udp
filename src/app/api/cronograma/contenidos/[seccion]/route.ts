import { NextRequest } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/server/auth";
import { isTrustedMutation } from "@/lib/server/requestSecurity";
import { requireDocente, jsonSinCache, respuestaDeError } from "@/lib/server/gestionAcceso";
import { guardarContenidos, obtenerContenidos } from "@/services/cronograma/contenidosRepository";

const seccionSchema = z.string().regex(/^[A-Z0-9_-]{3,40}$/i);
const contenidoSchema = z.object({
  orden: z.number().int().min(1),
  unidad: z.string().trim().min(1).max(200),
  tema: z.string().trim().min(1).max(300),
  sesionesEstimadas: z.number().int().min(1).max(100),
}).strict();
type Contexto = { params: Promise<{ seccion: string }> };

export async function GET(req: NextRequest, context: Contexto) {
  const auth = await requireDocente(req);
  if ("response" in auth) return auth.response;
  const { seccion } = await context.params;
  if (!seccionSchema.safeParse(seccion).success) return jsonSinCache({ error: "Sección inválida." }, 400);
  try {
    return jsonSinCache({ contenidos: await obtenerContenidos(seccion) });
  } catch (error) {
    return respuestaDeError(error, "GET /api/cronograma/contenidos");
  }
}

export async function PUT(req: NextRequest, context: Contexto) {
  if (!isTrustedMutation(req)) return jsonSinCache({ error: "Origen de solicitud inválido." }, 403);
  const auth = await requireRole(req, ["admin"]);
  if ("response" in auth) return auth.response;
  const { seccion } = await context.params;
  if (!seccionSchema.safeParse(seccion).success) return jsonSinCache({ error: "Sección inválida." }, 400);
  const body = await req.json().catch(() => null);
  const parsed = z.object({ contenidos: z.array(contenidoSchema).max(600) }).strict().safeParse(body);
  if (!parsed.success) return jsonSinCache({ error: "Revisa la lista de contenidos ingresada." }, 400);
  try {
    await guardarContenidos(seccion, parsed.data.contenidos);
    return jsonSinCache({ ok: true });
  } catch (error) {
    return respuestaDeError(error, "PUT /api/cronograma/contenidos");
  }
}
