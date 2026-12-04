import { createHash } from "node:crypto";
import type { EventoCalendario, TipoEvento } from "@/types/cronograma";

const MESES: Record<string, string> = {
  enero: "01", febrero: "02", marzo: "03", abril: "04", mayo: "05", junio: "06",
  julio: "07", agosto: "08", septiembre: "09", octubre: "10", noviembre: "11", diciembre: "12",
};

function uuidDeterminista(valor: string): string {
  const bytes = createHash("sha1").update(valor).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function rangoDeFechas(linea: string, anio: string): { desde: string; hasta: string } | null {
  const fecha = /^(\d{1,2})(?:\s+(al|y)\s+(\d{1,2}))?(?:\s+de)?\s+([a-záéíóú]+)(?:\s+al\s+(\d{1,2})\s+de\s+([a-záéíóú]+))?$/i.exec(linea.trim());
  if (!fecha) return null;
  const [, diaInicio, conector, diaMismoMes, mesInicio, diaFinMesDistinto, mesFinDistinto] = fecha;
  const mesInicial = MESES[mesInicio.toLocaleLowerCase("es")];
  const mesFinal = mesFinDistinto ? MESES[mesFinDistinto.toLocaleLowerCase("es")] : mesInicial;
  if (!mesInicial || !mesFinal) return null;
  const diaFin = diaFinMesDistinto ?? (conector ? diaMismoMes : diaInicio);
  const iso = (mes: string, dia: string) => `${anio}-${mes}-${dia.padStart(2, "0")}`;
  return { desde: iso(mesInicial, diaInicio), hasta: iso(mesFinal, diaFin) };
}

function eventoDesde(desde: string, hasta: string, titulo: string, periodo: string): EventoCalendario | null {
  let tipo: TipoEvento;
  if (/\binicio de clases segundo semestre\b/i.test(titulo)) tipo = "inicio_clases";
  else if (/\breceso de fiestas patrias\b/i.test(titulo)) tipo = "receso";
  else if (/\bferiado en chile\b/i.test(titulo)) tipo = "feriado";
  else if (/\bsuspensi[oó]n de (?:docencia|clases|las actividades|actividades)\b/i.test(titulo)) tipo = "suspension";
  else return null;

  const hora = /(?:desde|a contar de|a partir de)\s+(?:las\s+)?(\d{1,2}:\d{2})/i.exec(titulo)?.[1] ?? null;
  const mantieneVespertino = /\b(?:se mantienen|mantienen)\b.{0,80}\bvespertino\b/i.test(titulo);
  const jornada = /\bdiurnos?\b/i.test(titulo) || mantieneVespertino ? "diurna" : "todas";
  const identidad = `${periodo}|${tipo}|${desde}|${hasta}|${hora ?? ""}|${titulo.toLocaleLowerCase("es")}`;
  return {
    id: uuidDeterminista(identidad), periodo, tipo, desde, hasta, horaDesde: hora,
    jornada, titulo, aproximada: false, codigoAsignatura: null, fuente: "calendario_udp",
  };
}

/** Extrae solo hitos docentes y académicos explícitos del calendario institucional UDP. */
export function parsearCalendarioUdp(contenido: string, periodo: string): EventoCalendario[] {
  const anio = /^(\d{4})-[12]$/.exec(periodo)?.[1];
  if (!anio) throw new Error("El periodo debe tener formato YYYY-1 o YYYY-2.");

  const lineas = contenido.split(/\r?\n/).map((linea) => linea.trim()).filter(Boolean);
  const eventos = new Map<string, EventoCalendario>();
  for (let indice = 0; indice < lineas.length; indice += 1) {
    const rango = rangoDeFechas(lineas[indice], anio);
    if (!rango) continue;

    const detalles: string[] = [];
    for (let siguiente = indice + 1; siguiente < lineas.length; siguiente += 1) {
      if (rangoDeFechas(lineas[siguiente], anio)) break;
      detalles.push(lineas[siguiente]);
    }
    const titulo = detalles.at(-1) ?? "";
    const evento = eventoDesde(rango.desde, rango.hasta, titulo, periodo);
    if (evento) eventos.set(evento.id, evento);
  }
  return [...eventos.values()].sort((a, b) => a.desde.localeCompare(b.desde) || a.tipo.localeCompare(b.tipo));
}
