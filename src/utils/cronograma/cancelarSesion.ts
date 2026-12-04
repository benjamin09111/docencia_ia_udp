import type { Cronograma, SesionCronograma } from "@/types/cronograma";

export interface OpcionesCancelarSesion {
  correrContenidos: boolean;
}

const ordenar = (a: SesionCronograma, b: SesionCronograma): number =>
  a.fecha.localeCompare(b.fecha) || a.bloque.inicio.localeCompare(b.bloque.inicio) || a.id.localeCompare(b.id);

export function cancelarSesion(
  cron: Cronograma,
  id: string,
  motivo: string,
  opciones: OpcionesCancelarSesion,
): Cronograma {
  const sesiones = cron.semanas.flatMap((semana) => semana.sesiones).sort(ordenar);
  const indice = sesiones.findIndex((sesion) => sesion.id === id);
  if (indice < 0) return cron;

  const cancelada = sesiones[indice];
  if (cancelada.estado !== "programada") return cron;

  const actualizadas = new Map<string, SesionCronograma>();
  actualizadas.set(id, { ...cancelada, estado: "cancelada", motivo, editadoManual: true });
  if (opciones.correrContenidos) {
    const destinos = sesiones.slice(indice + 1).filter((sesion) => sesion.estado === "programada" && !sesion.editadoManual);
    let contenido = { contenido: cancelada.contenido, contenidoOrden: cancelada.contenidoOrden };
    for (const destino of destinos) {
      actualizadas.set(destino.id, { ...destino, ...contenido });
      contenido = { contenido: destino.contenido, contenidoOrden: destino.contenidoOrden };
    }
  }

  return {
    ...cron,
    semanas: cron.semanas.map((semana) => ({
      ...semana,
      sesiones: semana.sesiones.map((sesion) => actualizadas.get(sesion.id) ?? sesion),
    })),
  };
}
