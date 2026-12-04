import type { ContenidoPrograma, SesionCronograma } from "@/types/cronograma";

export interface ResultadoAsignacion {
  sesiones: SesionCronograma[];
  avisos: string[];
}

export function asignarContenidos(
  sesiones: SesionCronograma[],
  contenidos: ContenidoPrograma[],
): ResultadoAsignacion {
  const ordenados = [...contenidos].sort((a, b) => a.orden - b.orden);
  const cola = ordenados.flatMap((contenido) =>
    Array.from({ length: Math.max(1, Math.floor(contenido.sesionesEstimadas)) }, () => contenido),
  );
  const disponibles = sesiones.filter((sesion) => sesion.estado === "programada").length;
  const avisos = cola.length > disponibles
    ? [`Faltan ${cola.length - disponibles} sesiones para cubrir todos los contenidos.`]
    : [];
  let indice = 0;
  const resultado = sesiones.map((sesion) => {
    if (sesion.estado !== "programada") return sesion;
    const contenido = cola[indice++];
    return contenido
      ? { ...sesion, contenido: `${contenido.unidad}: ${contenido.tema}`, contenidoOrden: contenido.orden }
      : { ...sesion, contenido: "Repaso / por definir", contenidoOrden: null };
  });
  return { sesiones: resultado, avisos };
}
