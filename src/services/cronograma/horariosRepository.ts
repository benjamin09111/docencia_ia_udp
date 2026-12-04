import { getSupabaseAdmin } from "@/lib/server/supabaseAdmin";
import type { BloqueHorario } from "@/types/cronograma";

type SeccionFila = {
  id: string;
  horario_catedra_dias: number[] | null;
  horario_catedra_inicio: string | null;
  horario_catedra_fin: string | null;
  horario_catedra_sala: string | null;
};

const db = () => getSupabaseAdmin();
const hora = (valor: string | null) => valor?.slice(0, 5) ?? "";

async function buscarSeccion(seccion: string): Promise<SeccionFila | null> {
  const { data, error } = await db()
    .from("sections")
    .select("id,horario_catedra_dias,horario_catedra_inicio,horario_catedra_fin,horario_catedra_sala")
    .eq("code", seccion)
    .maybeSingle();
  if (error) throw new Error("No se pudo consultar la sección.");
  return data as SeccionFila | null;
}

/** Lee los bloques de cátedra detallados; usa el horario legado como respaldo de solo lectura. */
export async function obtenerBloques(seccion: string): Promise<BloqueHorario[]> {
  const fila = await buscarSeccion(seccion);
  if (!fila) return [];
  const { data, error } = await db()
    .from("section_schedules")
    .select("day_of_week,start_time,end_time,room")
    .eq("section_id", fila.id)
    .eq("type", "catedra")
    .order("day_of_week")
    .order("start_time");
  if (error) throw new Error("No se pudo consultar el horario.");
  if (data?.length) {
    return data.map((bloque) => ({
      tipo: "catedra",
      dia: bloque.day_of_week as BloqueHorario["dia"],
      inicio: hora(bloque.start_time),
      fin: hora(bloque.end_time),
      sala: bloque.room,
    }));
  }
  const inicio = hora(fila.horario_catedra_inicio);
  const fin = hora(fila.horario_catedra_fin);
  return (fila.horario_catedra_dias ?? []).map((dia) => ({
    tipo: "catedra",
    dia: dia as BloqueHorario["dia"],
    inicio,
    fin,
    sala: fila.horario_catedra_sala,
  }));
}

/** Reemplaza únicamente los bloques detallados de cátedra; ayudantías y laboratorios se conservan. */
export async function guardarBloques(seccion: string, bloques: BloqueHorario[]): Promise<void> {
  const fila = await buscarSeccion(seccion);
  if (!fila) throw new Error("No se encontró la sección.");
  const { error: deleteError } = await db()
    .from("section_schedules")
    .delete()
    .eq("section_id", fila.id)
    .eq("type", "catedra");
  if (deleteError) throw new Error("No se pudo guardar el horario.");
  if (bloques.length === 0) return;
  const { error } = await db().from("section_schedules").insert(bloques.map((bloque) => ({
    section_id: fila.id,
    type: "catedra",
    day_of_week: bloque.dia,
    start_time: bloque.inicio,
    end_time: bloque.fin,
    room: bloque.sala,
  })));
  if (error) throw new Error("No se pudo guardar el horario.");
}
