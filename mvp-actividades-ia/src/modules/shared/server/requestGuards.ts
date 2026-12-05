import "server-only";
import { NextResponse } from "next/server";
import { getSession } from "../../../lib/session";
import type { FlowErrorCode, FlowResult } from "./activityFlow";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const statusByCode: Record<FlowErrorCode, number> = { validation: 400, not_found: 404, out_of_scope: 422, agent_failed: 502, internal: 500 };

export const isUuid = (value: unknown): value is string => typeof value === "string" && uuidPattern.test(value);

export function errorResponse(status: number, message: string) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

export function flowResponse<T>(result: FlowResult<T>, successStatus = 200) {
  if (result.ok) return NextResponse.json(result.data, { status: successStatus, headers: { "Cache-Control": "no-store" } });
  return errorResponse(statusByCode[result.code] ?? 500, result.message);
}

/** Protección CSRF: las mutaciones solo se aceptan desde el mismo origen que sirve la app. */
function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

type Guarded = { owner: string; error?: undefined } | { owner?: undefined; error: NextResponse };

export async function guardRequest(request: Request, options: { mutation: boolean }): Promise<Guarded> {
  const session = await getSession();
  if (!session) return { error: errorResponse(401, "No autorizado") };
  if (options.mutation && !isSameOrigin(request)) return { error: errorResponse(403, "Origen no permitido") };
  return { owner: session.username };
}

/** Lee un cuerpo JSON con tipo de contenido y tamaño máximo estrictos. */
export async function readJson(request: Request, maxBytes: number): Promise<{ body: Record<string, unknown> } | { error: NextResponse }> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return { error: errorResponse(415, "Formato de solicitud no soportado") };
  }
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > maxBytes) return { error: errorResponse(413, "La solicitud es demasiado grande") };
  const raw = await request.text();
  if (Buffer.byteLength(raw) > maxBytes) return { error: errorResponse(413, "La solicitud es demasiado grande") };
  try {
    const body = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("no es objeto");
    return { body };
  } catch {
    return { error: errorResponse(400, "Solicitud inválida") };
  }
}

// Límite simple en memoria (MVP de un solo proceso): 1 generación simultánea y 8 por 10 minutos por usuario.
const windowMs = 10 * 60_000;
const maxPerWindow = 8;
const inFlight = new Set<string>();
const history = new Map<string, number[]>();

/** `release(usedAgents)`: solo las solicitudes que llegaron a los agentes (consumen IA) cuentan para el límite. */
export function acquireGenerationSlot(owner: string): { release: (usedAgents: boolean) => void } | { error: NextResponse } {
  const now = Date.now();
  const recent = (history.get(owner) ?? []).filter((time) => now - time < windowMs);
  history.set(owner, recent);
  if (inFlight.has(owner)) return { error: errorResponse(429, "Ya hay una actividad generándose. Espera a que termine.") };
  if (recent.length >= maxPerWindow) return { error: errorResponse(429, "Alcanzaste el límite de generaciones. Intenta en unos minutos.") };
  inFlight.add(owner);
  return {
    release: (usedAgents) => {
      inFlight.delete(owner);
      if (usedAgents) history.set(owner, [...(history.get(owner) ?? []), now]);
    },
  };
}
