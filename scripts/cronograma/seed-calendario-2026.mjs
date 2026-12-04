import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { FERIADOS_CHILE_2026 } from "../../src/constants/feriadosChile2026.ts";
import { CALENDARIO_FIC_2026_2 } from "../../src/constants/calendarioFic2026.ts";
import { eventoCalendarioAFila } from "../../src/services/cronograma/mapeos.ts";
import { parsearCalendarioUdp } from "../../src/utils/cronograma/parsearCalendarioUdp.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const calendario = await readFile(resolve(root, "udp_2026.md"), "utf8");
const eventosInstitucionales = parsearCalendarioUdp(calendario, "2026-2").filter((e) => e.tipo !== "feriado" && e.tipo !== "inicio_clases");
const eventos = [...eventosInstitucionales, ...FERIADOS_CHILE_2026, ...CALENDARIO_FIC_2026_2];
const filas = eventos.map(eventoCalendarioAFila);
const columnasTabla = ["id", "periodo", "tipo", "desde", "hasta", "hora_desde", "jornada", "titulo", "aproximada", "codigo_asignatura", "fuente"];

if (process.argv.includes("--dry-run")) {
  const columnasCorrectas = filas.every((fila) => {
    const columnas = Object.keys(fila);
    return columnas.length === columnasTabla.length && columnas.every((columna) => columnasTabla.includes(columna));
  });
  if (!columnasCorrectas) {
    console.error("El mapeo no coincide con las columnas de calendario_eventos.");
    process.exit(1);
  }
  console.log(`Vista previa 2026-2: ${eventos.length} eventos (${eventosInstitucionales.length} UDP, ${FERIADOS_CHILE_2026.length} feriados, ${CALENDARIO_FIC_2026_2.length} FIC).`);
  console.log(`Columnas Supabase: ${columnasTabla.join(", ")}`);
  for (const evento of eventos) console.log(`${evento.desde}–${evento.hasta} ${evento.tipo}: ${evento.titulo}`);
  process.exit(0);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !clave) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

const db = createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } });
const { error } = await db.from("calendario_eventos").upsert(filas, { onConflict: "id" });
if (error) {
  console.error("No se pudo cargar el calendario 2026-2.");
  process.exit(1);
}
console.log(`✓ Calendario 2026-2 cargado: ${eventos.length} eventos.`);
