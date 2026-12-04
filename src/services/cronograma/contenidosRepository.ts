import { getSupabaseAdmin } from "@/lib/server/supabaseAdmin";
import type { ContenidoPrograma } from "@/types/cronograma";
import { aContenidoPrograma, contenidoProgramaAFila } from "./mapeos";

const db = () => getSupabaseAdmin();

export async function obtenerContenidos(seccion: string): Promise<ContenidoPrograma[]> {
  const { data, error } = await db()
    .from("programa_contenidos")
    .select("orden,unidad,tema,sesiones_estimadas")
    .eq("seccion", seccion)
    .order("orden");
  if (error) throw new Error("No se pudieron consultar los contenidos del programa.");
  return (data ?? []).map(aContenidoPrograma);
}

/** Guarda la lista revisada conservando la unicidad sección/orden del contrato. */
export async function guardarContenidos(seccion: string, contenidos: ContenidoPrograma[]): Promise<void> {
  const filas = contenidos.map((contenido, indice) => contenidoProgramaAFila(
    { ...contenido, orden: indice + 1 }, seccion,
  ));
  if (filas.length) {
    const { error } = await db().from("programa_contenidos").upsert(filas, { onConflict: "seccion,orden" });
    if (error) throw new Error("No se pudieron guardar los contenidos del programa.");
  }
  const { error: deleteError } = await db().from("programa_contenidos").delete()
    .eq("seccion", seccion).gt("orden", filas.length);
  if (deleteError) throw new Error("No se pudieron actualizar los contenidos del programa.");
}
