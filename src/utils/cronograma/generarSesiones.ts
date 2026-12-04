import type { BloqueHorario, EstadoSesion, SesionCronograma } from "@/types/cronograma";
import type { DiaLectivo } from "./diasLectivos";

const horaAminutos = (hora: string): number => {
  const [horas, minutos] = hora.split(":").map(Number);
  return horas * 60 + minutos;
};

export function generarSesiones(dias: DiaLectivo[], bloques: BloqueHorario[]): SesionCronograma[] {
  return dias.flatMap((dia) =>
    bloques
      .filter((bloque) => bloque.tipo === "catedra" && bloque.dia === dia.diaSemana)
      .map((bloque) => {
        const eventosSinClase = dia.eventos.filter((evento) => {
          if (evento.tipo === "feriado" || evento.tipo === "receso") return true;
          if (evento.tipo !== "suspension") return false;
          return evento.horaDesde === null || horaAminutos(bloque.inicio) >= horaAminutos(evento.horaDesde);
        });
        const evento = eventosSinClase[0];
        const estado: EstadoSesion = evento ? "sin_clases" : "programada";
        return {
          id: `${dia.fecha}-${bloque.tipo}-${bloque.inicio}`,
          fecha: dia.fecha,
          bloque,
          contenido: "",
          contenidoOrden: null,
          estado,
          motivo: evento?.titulo ?? null,
          editadoManual: false,
        };
      }),
  );
}
