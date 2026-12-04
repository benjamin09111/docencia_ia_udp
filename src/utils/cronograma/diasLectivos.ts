import type { EventoCalendario } from "@/types/cronograma";

export interface DiaLectivo {
  fecha: string;
  diaSemana: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  eventos: EventoCalendario[];
}

const fechaValida = (fecha: string): boolean => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!match) return false;
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  return date.toISOString().slice(0, 10) === fecha;
};

export function diasLectivos(eventos: EventoCalendario[], periodo: string): DiaLectivo[] {
  const delPeriodo = eventos.filter((evento) => evento.periodo === periodo);
  const inicio = delPeriodo.find((evento) => evento.tipo === "inicio_clases")?.desde;
  const fin = delPeriodo.find((evento) => evento.tipo === "fin_clases")?.hasta;
  if (!inicio || !fin || !fechaValida(inicio) || !fechaValida(fin) || inicio > fin) return [];

  const dias: DiaLectivo[] = [];
  const cursor = new Date(`${inicio}T00:00:00Z`);
  const limite = new Date(`${fin}T00:00:00Z`);
  while (cursor <= limite) {
    const fecha = cursor.toISOString().slice(0, 10);
    const weekday = cursor.getUTCDay() || 7;
    if (weekday !== 7) {
      dias.push({
        fecha,
        diaSemana: weekday as DiaLectivo["diaSemana"],
        eventos: delPeriodo.filter((evento) => evento.tipo !== "inicio_clases" && evento.tipo !== "fin_clases" && evento.desde <= fecha && evento.hasta >= fecha),
      });
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dias;
}
