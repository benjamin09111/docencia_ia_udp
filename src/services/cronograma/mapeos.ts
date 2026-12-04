import type {
  BloqueHorario,
  ContenidoPrograma,
  Cronograma,
  EventoCalendario,
  SemanaCronograma,
  SesionCronograma,
} from "@/types/cronograma";

type Fila = Record<string, unknown>;

const texto = (valor: unknown): string => String(valor ?? "");
const textoONull = (valor: unknown): string | null =>
  typeof valor === "string" ? valor : null;

export type FilaEventoCalendario = Fila & {
  id: string;
  periodo: string;
  tipo: EventoCalendario["tipo"];
  desde: string;
  hasta: string;
  hora_desde: string | null;
  jornada: EventoCalendario["jornada"];
  titulo: string;
  aproximada: boolean;
  codigo_asignatura: string | null;
  fuente: EventoCalendario["fuente"];
};

export function aEventoCalendario(f: Fila): EventoCalendario {
  return {
    id: texto(f.id), periodo: texto(f.periodo), tipo: f.tipo as EventoCalendario["tipo"],
    desde: texto(f.desde), hasta: texto(f.hasta),
    horaDesde: textoONull(f.hora_desde)?.slice(0, 5) ?? null,
    jornada: f.jornada as EventoCalendario["jornada"], titulo: texto(f.titulo),
    aproximada: Boolean(f.aproximada), codigoAsignatura: textoONull(f.codigo_asignatura),
    fuente: f.fuente as EventoCalendario["fuente"],
  };
}

export function eventoCalendarioAFila(e: EventoCalendario): FilaEventoCalendario {
  return {
    id: e.id, periodo: e.periodo, tipo: e.tipo, desde: e.desde, hasta: e.hasta,
    hora_desde: e.horaDesde, jornada: e.jornada, titulo: e.titulo,
    aproximada: e.aproximada, codigo_asignatura: e.codigoAsignatura, fuente: e.fuente,
  };
}

export function aContenidoPrograma(f: Fila): ContenidoPrograma {
  return {
    orden: Number(f.orden), unidad: texto(f.unidad), tema: texto(f.tema),
    sesionesEstimadas: Number(f.sesiones_estimadas),
  };
}

export function contenidoProgramaAFila(c: ContenidoPrograma, seccion: string): Fila {
  return {
    seccion, orden: c.orden, unidad: c.unidad, tema: c.tema,
    sesiones_estimadas: c.sesionesEstimadas,
  };
}

export function aSesionCronograma(f: Fila): SesionCronograma {
  return {
    id: texto(f.id), fecha: texto(f.fecha), bloque: f.bloque as BloqueHorario,
    contenido: texto(f.contenido),
    contenidoOrden: f.contenido_orden == null ? null : Number(f.contenido_orden),
    estado: f.estado as SesionCronograma["estado"], motivo: textoONull(f.motivo),
    editadoManual: Boolean(f.editado_manual),
  };
}

export function sesionCronogramaAFila(s: SesionCronograma, semanaId: string): Fila {
  return {
    semana_id: semanaId, fecha: s.fecha, bloque: s.bloque, contenido: s.contenido,
    contenido_orden: s.contenidoOrden, estado: s.estado, motivo: s.motivo,
    editado_manual: s.editadoManual,
  };
}

export function aSemanaCronograma(f: Fila, sesiones: SesionCronograma[] = []): SemanaCronograma {
  return {
    semana: Number(f.semana), lunes: texto(f.lunes), sesiones,
    ayudantia: texto(f.ayudantia), evalIndividuales: texto(f.eval_individuales),
    evalGrupales: texto(f.eval_grupales), laboratorios: texto(f.laboratorios),
    observaciones: texto(f.observaciones),
    especial: (f.especial ?? null) as SemanaCronograma["especial"],
    camposEditados: Array.isArray(f.campos_editados) ? f.campos_editados.map(String) : [],
  };
}

export function semanaCronogramaAFila(s: SemanaCronograma, cronogramaId: string): Fila {
  return {
    cronograma_id: cronogramaId, semana: s.semana, lunes: s.lunes,
    ayudantia: s.ayudantia, eval_individuales: s.evalIndividuales,
    eval_grupales: s.evalGrupales, laboratorios: s.laboratorios,
    observaciones: s.observaciones, especial: s.especial, campos_editados: s.camposEditados,
  };
}

export function aCronograma(f: Fila, semanas: SemanaCronograma[] = []): Cronograma {
  return {
    id: texto(f.id), seccion: texto(f.seccion), periodo: texto(f.periodo),
    version: Number(f.version), generadoEn: texto(f.generado_en), semanas,
  };
}

export function cronogramaAFila(c: Cronograma, updatedBy: string | null = null): Fila {
  return {
    id: c.id, seccion: c.seccion, periodo: c.periodo, version: c.version,
    generado_en: c.generadoEn, updated_by: updatedBy,
  };
}
