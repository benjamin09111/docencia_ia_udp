import { getSupabaseAdmin } from "@/lib/server/supabaseAdmin";
import type { EventoCalendario } from "@/types/cronograma";
import { aEventoCalendario, eventoCalendarioAFila } from "./mapeos";

const db = () => getSupabaseAdmin();

function revisarError(operacion: string, error: { code?: string; message?: string } | null): void {
  if (!error) return;
  console.error(`[cronograma] ${operacion}:`, error.code, error.message);
  throw new Error("No se pudo procesar el calendario.");
}

/** Devuelve los eventos globales y, si se indica, los de esa asignatura. */
export async function listarEventosCalendario(
  periodo: string,
  codigoAsignatura?: string
): Promise<EventoCalendario[]> {
  const globales = await db()
    .from("calendario_eventos")
    .select("*")
    .eq("periodo", periodo)
    .is("codigo_asignatura", null)
    .order("desde", { ascending: true });
  revisarError("listar globales", globales.error);

  let especificos: EventoCalendario[] = [];
  if (codigoAsignatura) {
    const porAsignatura = await db()
      .from("calendario_eventos")
      .select("*")
      .eq("periodo", periodo)
      .eq("codigo_asignatura", codigoAsignatura)
      .order("desde", { ascending: true });
    revisarError("listar por asignatura", porAsignatura.error);
    especificos = (porAsignatura.data ?? []).map(aEventoCalendario);
  }

  return [...(globales.data ?? []).map(aEventoCalendario), ...especificos]
    .sort((a, b) => a.desde.localeCompare(b.desde) || a.hasta.localeCompare(b.hasta));
}

/** Inserta o actualiza los eventos por su UUID estable, sin borrar otras fuentes. */
export async function upsertEventosCalendario(eventos: EventoCalendario[]): Promise<void> {
  if (eventos.length === 0) return;
  const { error } = await db()
    .from("calendario_eventos")
    .upsert(eventos.map(eventoCalendarioAFila), { onConflict: "id" });
  revisarError("upsert", error);
}
