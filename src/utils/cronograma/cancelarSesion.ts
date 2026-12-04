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
  const actualizadas = new Map<string, SesionCronograma>();
  actualizadas.set(id, { ...cancelada, estado: "cancelada", motivo, editadoManual: true });
  if (opciones.correrContenidos) {
    const desplazables = sesiones.slice(indice).filter((sesion) => sesion.estado === "programada" && !sesion.editadoManual);
    const contenidos = desplazables.map((sesion) => ({ contenido: sesion.contenido, contenidoOrden: sesion.contenidoOrden }));
    const destino = desplazables.slice(1);
    destino.forEach((sesion, i) => {
      const contenido = contenidos[i];
      actualizadas.set(sesion.id, { ...sesion, ...contenido });
    });
  }

  return {
    ...cron,
    semanas: cron.semanas.map((semana) => ({
      ...semana,
      sesiones: semana.sesiones.map((sesion) => actualizadas.get(sesion.id) ?? sesion),
    })),
  };
}
