import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { FERIADOS_CHILE_2026 } from "../../src/constants/feriadosChile2026.ts";
import { parsearCalendarioUdp } from "../../src/utils/cronograma/parsearCalendarioUdp.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const calendario = await readFile(resolve(root, "udp_2026.md"), "utf8");
const eventosInstitucionales = parsearCalendarioUdp(calendario, "2026-2").filter((e) => e.tipo !== "feriado");
const eventos = [...eventosInstitucionales, ...FERIADOS_CHILE_2026];

if (process.argv.includes("--dry-run")) {
  console.log(`Vista previa 2026-2: ${eventos.length} eventos (${eventosInstitucionales.length} UDP, ${FERIADOS_CHILE_2026.length} feriados).`);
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
const { error } = await db.from("calendario_eventos").upsert(eventos, { onConflict: "id" });
if (error) {
  console.error("No se pudo cargar el calendario 2026-2.");
  process.exit(1);
}
console.log(`✓ Calendario 2026-2 cargado: ${eventos.length} eventos.`);
