import type { Cronograma, SemanaCronograma, SesionCronograma } from "@/types/cronograma";

const CAMPOS_PROTEGIDOS: (keyof SemanaCronograma)[] = [
  "ayudantia", "evalIndividuales", "evalGrupales", "laboratorios", "observaciones", "especial",
];

function fusionarSemana(nueva: SemanaCronograma, anterior?: SemanaCronograma): SemanaCronograma {
  if (!anterior) return nueva;
  const editadas = new Map(anterior.sesiones.filter((sesion) => sesion.editadoManual).map((sesion) => [sesion.id, sesion]));
  const sesiones: SesionCronograma[] = nueva.sesiones.map((sesion) => {
    const previa = editadas.get(sesion.id);
    return previa ? { ...previa } : sesion;
  });
  const fusionada: SemanaCronograma = {
    ...nueva,
    sesiones,
    camposEditados: [...new Set([...nueva.camposEditados, ...anterior.camposEditados])],
  };
  for (const campo of anterior.camposEditados) {
    if (CAMPOS_PROTEGIDOS.includes(campo as keyof SemanaCronograma)) {
      const key = campo as keyof SemanaCronograma;
      (fusionada as unknown as Record<string, unknown>)[key] = anterior[key];
    }
  }
  return fusionada;
}

export function fusionarEdiciones(nuevo: Cronograma, anterior?: Cronograma | null): Cronograma {
  if (!anterior) return nuevo;
  const semanasAnteriores = new Map(anterior.semanas.map((semana) => [semana.lunes, semana]));
  return {
    ...nuevo,
    semanas: nuevo.semanas.map((semana) => fusionarSemana(semana, semanasAnteriores.get(semana.lunes))),
  };
}
