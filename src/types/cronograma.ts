export type TipoEvento =
  | "inicio_clases" | "fin_clases" | "feriado" | "receso" | "suspension"
  | "semana_solemnes" | "solemne" | "examenes" | "hito";

export interface EventoCalendario {
  id: string;
  periodo: string;                 // "2026-2"
  tipo: TipoEvento;
  desde: string;                   // YYYY-MM-DD inclusive
  hasta: string;                   // YYYY-MM-DD inclusive
  horaDesde: string | null;        // suspensión parcial, ej. "13:00"
  jornada: "diurna" | "vespertina" | "todas";
  titulo: string;
  aproximada: boolean;             // true hasta que el admin publique fechas oficiales
  codigoAsignatura: string | null; // null = aplica a toda la universidad
  fuente: "calendario_udp" | "feriados_oficiales" | "pdf_solemnes" | "manual";
}

export interface BloqueHorario {
  tipo: "catedra" | "ayudantia" | "laboratorio";
  dia: 1 | 2 | 3 | 4 | 5 | 6 | 7;  // 1 = lunes
  inicio: string;                  // "08:30"
  fin: string;
  sala: string | null;
}

export interface ContenidoPrograma {
  orden: number;
  unidad: string;
  tema: string;
  sesionesEstimadas: number;       // >= 1
}

export type EstadoSesion = "programada" | "cancelada" | "sin_clases"; // sin_clases = feriado/receso/suspensión

export interface SesionCronograma {
  id: string;
  fecha: string;
  bloque: BloqueHorario;
  contenido: string;
  contenidoOrden: number | null;
  estado: EstadoSesion;
  motivo: string | null;
  editadoManual: boolean;
}

export interface SemanaCronograma {
  semana: number;
  lunes: string;
  sesiones: SesionCronograma[];    // una columna por bloque de cátedra
  ayudantia: string;
  evalIndividuales: string;
  evalGrupales: string;
  laboratorios: string;
  observaciones: string;
  especial: { tipo: "receso" | "solemne1" | "solemne2" | "examenes"; texto: string; aproximada: boolean } | null;
  camposEditados: string[];        // campos de semana editados a mano
}

export interface Cronograma {
  id: string;
  seccion: string;                 // ej. "CIT3000_CA02"
  periodo: string;
  version: number;
  generadoEn: string;
  semanas: SemanaCronograma[];
}
