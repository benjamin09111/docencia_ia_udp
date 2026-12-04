import { z } from "zod";
import { ErrorIa, type ClienteIa, type MensajeChat } from "@/lib/server/aiClient";
import { rellenarPrompt } from "@/lib/server/prompts";
import { prepararTextoProgramaParaIa } from "@/utils/gestion/redactarTexto";
import type { ContenidoPrograma } from "@/types/cronograma";

const temasSchema = z.array(z.object({
  titulo: z.string().trim().min(1).max(300),
  sesiones_estimadas: z.number().int().positive().max(100),
}).strict()).max(200);
const respuestaSchema = z.object({
  unidades: z.array(z.object({ nombre: z.string().trim().min(1).max(200), temas: temasSchema }).strict()).max(40),
}).strict();

export type ResultadoParseoContenidos =
  | { ok: true; contenidos: ContenidoPrograma[] }
  | { ok: false; error: string };

export type ResultadoExtraccionContenidos =
  | { fuente: "ia"; contenidos: ContenidoPrograma[]; avisos: string[] }
  | { fuente: "vacio"; contenidos: []; motivo: string };

export interface PromptsContenidos { sistema: string; corregir: string }

export function parsearRespuestaContenidos(texto: string): ResultadoParseoContenidos {
  let json: unknown;
  try {
    json = JSON.parse(texto);
  } catch {
    return { ok: false, error: "La respuesta no es JSON válido." };
  }
  const parseo = respuestaSchema.safeParse(json);
  if (!parseo.success) return { ok: false, error: "El JSON no cumple el esquema de unidades y temas." };
  const contenidos = parseo.data.unidades.flatMap((unidad) => unidad.temas.map((tema) => ({
    orden: 0,
    unidad: unidad.nombre,
    tema: tema.titulo,
    sesionesEstimadas: tema.sesiones_estimadas,
  })));
  return { ok: true, contenidos: contenidos.map((contenido, orden) => ({ ...contenido, orden: orden + 1 })) };
}

export async function extraerContenidosConIa(
  textoPrograma: string,
  cliente: ClienteIa,
  prompts: PromptsContenidos,
): Promise<ResultadoExtraccionContenidos> {
  const { texto, recortado } = prepararTextoProgramaParaIa(textoPrograma);
  const mensajes: MensajeChat[] = [
    { role: "system", content: prompts.sistema },
    { role: "user", content: `<programa>\n${texto}\n</programa>` },
  ];
  let ultimoError = "";
  for (let intento = 0; intento < 2; intento += 1) {
    let respuesta: string;
    try {
      respuesta = await cliente(mensajes);
    } catch (error) {
      const motivo = error instanceof ErrorIa ? error.message : "No se pudo consultar la IA.";
      console.error("[cronograma] extracción de contenidos:", error instanceof Error ? error.message : error);
      return { fuente: "vacio", contenidos: [], motivo: `${motivo} Completa los contenidos a mano.` };
    }
    const parseo = parsearRespuestaContenidos(respuesta);
    if (parseo.ok) return { fuente: "ia", contenidos: parseo.contenidos, avisos: recortado ? ["Se procesó solo la primera parte del programa; revisa la lista completa."] : [] };
    ultimoError = parseo.error;
    if (intento === 0) mensajes.push(
      { role: "assistant", content: respuesta.slice(0, 8000) },
      { role: "user", content: rellenarPrompt(prompts.corregir, { errores: parseo.error }) },
    );
  }
  console.error("[cronograma] respuesta de contenidos inválida tras un reintento:", ultimoError);
  return { fuente: "vacio", contenidos: [], motivo: "La IA no entregó contenidos válidos. Completa la lista a mano." };
}
