import { NextRequest } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/server/auth";
import { isTrustedMutation } from "@/lib/server/requestSecurity";
import { jsonSinCache, respuestaDeError } from "@/lib/server/gestionAcceso";
import { guardarBloques, obtenerBloques } from "@/services/cronograma/horariosRepository";

const paramsSchema = z.object({ seccion: z.string().regex(/^[A-Z0-9_-]{3,40}$/i) });
const horarioSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const bloqueSchema = z.object({
  tipo: z.literal("catedra"),
  dia: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6), z.literal(7)]),
  inicio: horarioSchema,
  fin: horarioSchema,
  sala: z.string().trim().max(100).nullable(),
}).refine((bloque) => bloque.inicio < bloque.fin, "El fin debe ser posterior al inicio.");

type Contexto = { params: Promise<{ seccion: string }> };

export async function GET(req: NextRequest, context: Contexto) {
  const auth = await requireRole(req, ["admin"]);
  if ("response" in auth) return auth.response;
  const params = paramsSchema.safeParse(await context.params);
  if (!params.success) return jsonSinCache({ error: "Sección inválida." }, 400);
  try {
    return jsonSinCache({ bloques: await obtenerBloques(params.data.seccion) });
  } catch (error) {
    return respuestaDeError(error, "GET /api/cronograma/horarios");
  }
}

export async function PUT(req: NextRequest, context: Contexto) {
  if (!isTrustedMutation(req)) return jsonSinCache({ error: "Origen de solicitud inválido." }, 403);
  const auth = await requireRole(req, ["admin"]);
  if ("response" in auth) return auth.response;
  const params = paramsSchema.safeParse(await context.params);
  if (!params.success) return jsonSinCache({ error: "Sección inválida." }, 400);
  const body = await req.json().catch(() => null);
  const parsed = z.object({ bloques: z.array(bloqueSchema).max(14) }).safeParse(body);
  if (!parsed.success) return jsonSinCache({ error: "Revisa los bloques de cátedra ingresados." }, 400);
  try {
    await guardarBloques(params.data.seccion, parsed.data.bloques);
    return jsonSinCache({ ok: true });
  } catch (error) {
    return respuestaDeError(error, "PUT /api/cronograma/horarios");
  }
}
