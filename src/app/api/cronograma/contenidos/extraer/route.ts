import { NextRequest } from "next/server";
import { requireDocente, jsonSinCache, respuestaDeError } from "@/lib/server/gestionAcceso";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { configIaDesdeEntorno, crearClienteIa } from "@/lib/server/aiClient";
import { cargarPrompt } from "@/lib/server/prompts";
import { extraerContenidosConIa } from "@/services/cronograma/extraerContenidos";
import { extraerTextoPdf } from "@/services/gestion/extraerPrograma";

export const runtime = "nodejs";
export const maxDuration = 120;
const MAX_BYTES = 4 * 1024 * 1024;
const esPdf = (bytes: Uint8Array) => bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;

export async function POST(req: NextRequest) {
  const auth = await requireDocente(req);
  if ("response" in auth) return auth.response;
  try {
    if (Number(req.headers.get("content-length") || 0) > MAX_BYTES + 64 * 1024) {
      return jsonSinCache({ error: "El PDF debe pesar menos de 4 MB." }, 413);
    }
    const form = await req.formData().catch(() => null);
    const archivo = form?.get("programa");
    if (!(archivo instanceof File) || archivo.size === 0 || archivo.size > MAX_BYTES) {
      return jsonSinCache({ error: "Adjunta un PDF del programa de hasta 4 MB." }, 400);
    }
    const bytes = new Uint8Array(await archivo.arrayBuffer());
    if (!esPdf(bytes)) return jsonSinCache({ error: "El archivo no es un PDF válido." }, 400);

    const config = configIaDesdeEntorno();
    if (!config) return jsonSinCache({
      fuente: "vacio", contenidos: [],
      motivo: "La extracción con IA no está habilitada en este servidor. Completa los contenidos a mano.",
    });
    const limite = checkRateLimit(`ai:cronograma:${auth.session.userId}`, 10, 10 * 60 * 1000);
    if (!limite.allowed) return jsonSinCache({ error: "Has procesado varios programas. Espera unos minutos." }, 429);

    let texto: string;
    try {
      texto = await extraerTextoPdf(bytes);
    } catch (error) {
      console.error("[cronograma] no se pudo leer el PDF:", error instanceof Error ? error.message : error);
      return jsonSinCache({ error: "No se pudo leer el PDF. Revisa que no esté dañado ni protegido con clave." }, 400);
    }
    if (texto.replace(/\s/g, "").length < 50) return jsonSinCache({
      fuente: "vacio", contenidos: [], motivo: "El PDF no tiene texto seleccionable. Completa los contenidos a mano.",
    });
    const [sistema] = await Promise.all([cargarPrompt("extraer-contenidos.system.md")]);
    const resultado = await extraerContenidosConIa(texto, crearClienteIa(config), {
      sistema,
      corregir: "Corrige la respuesta para que cumpla el JSON solicitado. Errores: {{errores}}. Devuelve solo JSON.",
    });
    return jsonSinCache(resultado);
  } catch (error) {
    return respuestaDeError(error, "POST /api/cronograma/contenidos/extraer");
  }
}
