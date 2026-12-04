# Cronograma dinámico — Plan de desarrollo, gitflow y orquestación

Rama épica: `feat/cronograma` · Base: `staging` · Sandbox de pruebas: `CIT3000_CA02` (AGENTS.md §6)
Tareas listas para agentes: [`tareas.md`](./tareas.md)

---

## 1. Requisitos (R) y dónde se resuelven

| R | Requisito | Fase |
|---|-----------|------|
| R1 | Mantener el visual actual (colores, estructura de tabla, filas especiales) | F3b |
| R2 | Tomar el calendario académico que publica la universidad | F1 |
| R3 | Tomar los feriados oficiales | F1 |
| R4 | Tomar el programa del curso (contenidos) | F2 |
| R5 | Admin indica días y horarios del curso | F2 |
| R6 | Generar el cronograma dinámico distribuyendo contenidos en las fechas | F3a + F3b |
| R7 / R9 | El profesor edita cualquier casilla | F4 |
| R8 | Cancelar una clase | F4 |
| R10 | Cronograma actualizado en la página de inicio del curso | F5 |
| R11 | Fechas de solemnes aproximadas (marcadas como tal) | F1 + F3a + F6 |
| R12 | Admin sube PDF de solemnes → actualiza todos los cronogramas relacionados | F6 |

## 2. Diagnóstico del código actual

| Pieza | Estado hoy | Qué cambia |
|-------|-----------|-----------|
| `src/components/modules/teacher/CourseCronogramaView.tsx` + `cronograma/CronogramaTableRow.tsx` | Visual correcto. Columnas fijas "Martes / Viernes", semestre y docentes hardcodeados | Se conserva el estilo; columnas de cátedra dinámicas según horario; datos desde API |
| `src/services/cronogramaService.ts` | 18 filas hardcodeadas (`INITIAL_CRONOGRAMA_ROWS`) + `localStorage` | Reemplazado por repositorio Supabase + API |
| `dashboard/DashboardScheduleProgressSection.tsx` | `currentWeekNumber = 8` fijo | Semana actual calculada por fecha |
| `services/courseFrontPageService.ts` + `homepage/CourseHomePageEditor.tsx` (557 líneas) | Página de inicio con **otro** modelo de cronograma, editable aparte | Lee del mismo cronograma (fuente única); subtab extraída a su propio componente |
| `admin/AdminSectionScheduleEditor.tsx` | Solo edita horario de **ayudantía** (es del módulo de asistencia) | No se toca. Cátedra se edita en un editor nuevo (F2) |
| Tabla `section_schedules` (schema.sql) | Existe (cátedra/ayudantía/lab, día, horas) y **no se usa en el código** | Fuente de horarios del cronograma |
| Tabla `academic_terms` | Fechas de inicio/fin del semestre | Se reutiliza |
| `services/gestion/extraerPrograma.ts` + `prompts/extraer-programa.system.md` | Extrae del PDF del programa **solo la evaluación** | Nuevo prompt para extraer **contenidos/unidades** (mismo patrón) |
| Tabla `evaluaciones` (Módulo 1) | Solemnes, tareas, ponderaciones | Se enlazan para poblar columnas de evaluación |
| `udp_2026.md` | Calendario UDP 2026 ya scrapeado | Seed del calendario institucional |
| `cronograma.pdf` | Ejemplo del formato real de cronograma | Referencia visual |
| `class_sessions.status = 'cancelada'` | Pertenece a asistencia (congelado) | **No** se usa; la cancelación vive en tablas del cronograma |

## 3. Arquitectura propuesta

### 3.1 Flujo

```
calendario_eventos (UDP + feriados + solemnes) ─┐
section_schedules (bloques de cátedra)        ──┼─► motor puro (src/utils/cronograma) ─► cronograma generado
programa_contenidos (desde PDF del programa)  ──┤                                         │
evaluaciones (Módulo 1)                       ──┘            ediciones del profesor ◄────┤ (se preservan al regenerar)
                                                                                          ▼
                                     Vista Cronograma · Dashboard · Página de inicio · (Vista estudiante)
```

### 3.2 Contrato de tipos (`src/types/cronograma.ts`) — se crea en F0 y todos los agentes lo respetan

```ts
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
```

### 3.3 Tablas nuevas (migraciones idempotentes, RLS + solo `service_role`, patrón `20261118_modulo1_*`)

- `calendario_eventos`: espejo de `EventoCalendario`.
- `programa_contenidos`: `seccion`, `orden`, `unidad`, `tema`, `sesiones_estimadas`.
- `cronogramas`: `seccion`, `periodo`, `version`, `generado_en`, `updated_by`.
- `cronograma_semanas`: columnas de semana + `especial` JSONB + `campos_editados` TEXT[].
- `cronograma_sesiones`: una fila por sesión, con `estado`, `motivo` y `editado_manual`.
- `solemnes_publicaciones`: historial de PDFs subidos por el admin (archivo, fecha, quién, filas aplicadas).

### 3.4 Motor puro (`src/utils/cronograma/`, sin I/O, 100% testeado con vitest)

| Función | Qué hace |
|---------|----------|
| `diasLectivos(eventos, periodo)` | Días hábiles entre inicio y fin de clases, marcando feriados, recesos y suspensiones |
| `generarSesiones(dias, bloques)` | Crea una sesión por cada día que calza con un bloque de cátedra. Suspensión parcial: compara `horaDesde` con la hora del bloque |
| `asignarContenidos(sesiones, contenidos)` | Reparte los contenidos en orden según `sesionesEstimadas`. Avisa si sobran o faltan sesiones |
| `marcarEvaluaciones(semanas, eventos, evaluaciones)` | Filas especiales (receso, solemnes, exámenes) y columnas de evaluación |
| `agruparPorSemana(sesiones, eventos)` | Arma `SemanaCronograma[]` para la vista |
| `fusionarEdiciones(nuevo, anterior)` | Al regenerar, conserva todo lo marcado `editadoManual` o listado en `camposEditados` |
| `cancelarSesion(cron, id, motivo, { correrContenidos })` | Marca la sesión como cancelada y, si se pide, corre los contenidos no editados a las siguientes sesiones |
| `semanaActual(cron, hoy)` | Para el dashboard y la página de inicio |

## 4. Repositorio y gitflow

### 4.1 ¿Fork o repo principal?

- `victorbarrera1/act-ia` **no es un fork de GitHub** (no tiene repositorio padre) y está 31 commits atrás de `main`. GitHub **no permite abrir un PR** desde ahí hacia `benjamin09111/docencia_ia_udp`.
- Tienes permiso de push en `benjamin09111/docencia_ia_udp`, y el equipo ya trabaja así: ramas `feat/*` con PR hacia `staging` (ver PR #4).
- **Recomendación:** trabajar con ramas en el repo principal. `act-ia` queda como respaldo personal o se archiva.
- Si el equipo prefiere que uses fork, crea uno real con el botón *Fork* de GitHub (quedaría `victorbarrera1/docencia_ia_udp`, igual que hizo astato86 en el PR #3). El flujo de ramas es el mismo; solo cambia que `origin` es el fork y `upstream` el principal.

### 4.2 Modelo de ramas

```
main ············································ producción (solo cuando el equipo lo pida)
  ▲ PR release
staging ········································· integración y pruebas del equipo
  ▲ PR por hito (M1, M2, M3)
feat/cronograma ································· rama épica (tuya)
  ▲ PR por fase (rebase and merge: conserva los commits chicos)
  ├─ feat/cronograma-f0-contrato
  ├─ feat/cronograma-f1-calendario      ┐
  ├─ feat/cronograma-f2-programa        ├ pueden correr en paralelo (un agente cada una)
  ├─ feat/cronograma-f3a-motor          ┘
  ├─ feat/cronograma-f3b-vista
  ├─ feat/cronograma-f4-edicion
  ├─ feat/cronograma-f5-inicio
  └─ feat/cronograma-f6-solemnes-pdf
```

Hitos (PR `feat/cronograma` → `staging`):

- **M1** = F0 + F1 + F2 + F3a + F3b: cronograma dinámico generado y visible.
- **M2** = F4 + F5: edición del profesor, cancelación, página de inicio y dashboard.
- **M3** = F6: el admin sube el PDF de solemnes y se propaga a los cursos.

### 4.3 Convenciones

- Commits chicos, uno por paso (lista en cada tarea), sin firmas de herramientas: `feat(cronograma): …`, `fix(cronograma): …`, `test(cronograma): …`, `chore(cronograma): …` (mismo estilo que `feat(gestion)`).
- Migraciones: `supabase/migrations/2026MMDD_cronograma_<tema>.sql`, idempotentes.
- Sincronizar la épica con `staging` antes de abrir cada PR de hito, y al menos una vez por semana (merge, sin rebase, porque la rama está publicada).

### 4.4 Comandos de arranque (en tu máquina)

```bash
git clone https://github.com/benjamin09111/docencia_ia_udp.git
```

```bash
cd docencia_ia_udp && git switch staging && git switch -c feat/cronograma && git push -u origin feat/cronograma
```

Un worktree por agente, para que agentes en paralelo no se pisen:

```bash
git worktree add ../cron-f1 -b feat/cronograma-f1-calendario feat/cronograma
```

Sincronizar la épica:

```bash
git switch feat/cronograma && git pull && git fetch origin staging && git merge origin/staging && git push
```

## 5. Loop de trabajo (se repite por cada fase)

```
┌─► 1. SINCRONIZAR  épica al día con staging
│   2. DESPACHAR    crear worktree + rama de fase; entregar al agente de Orca su paquete de tareas.md
│   3. CONSTRUIR    el agente trabaja por capas: tipos → utils puros + tests → migración/repos/API → UI
│   4. VERIFICAR    npm test · npx tsc --noEmit · npm run security:scan · regla de 200 líneas · prueba manual en CIT3000_CA02
│   5. REVISAR      agente revisor de Orca contrasta con los criterios de aceptación (checklist del paquete)
│   6. INTEGRAR     PR fase → feat/cronograma (rebase and merge). Actualizar §7 si cambió alguna decisión
│   7. ¿CIERRA HITO? npm run build + PR feat/cronograma → staging + revisión de Claude + demo
└── 8. Siguiente fase (o la siguiente en paralelo)
```

Regla de escape: si un agente falla 2 veces seguidas en la verificación, o necesita tocar un archivo fuera de su paquete, se detiene y escala (a ti o a Claude) en vez de improvisar.

## 6. Orquestación en Orca (para cuidar el uso de Claude)

| Rol | Quién | Cuándo |
|-----|-------|--------|
| Arquitecto / planificación | Claude | Ya hecho (este documento). Solo vuelve si cambia una decisión grande |
| Implementador backend (datos, motor, API) | Agente GPT en Orca | F0, F1, F2, F3a, F6 (backend) |
| Implementador frontend (Canvas UI) | Agente GPT en Orca | F3b, F4, F5, F6 (UI) |
| Verificador | Agente GPT en Orca, distinto del implementador | Al cerrar cada fase: corre comandos y marca los criterios |
| Revisor de hito | Claude (`/code-review`) | Solo en los 3 PRs de hito (M1, M2, M3) |

- Todos los agentes leen `AGENTS.md` (los agentes GPT/Codex lo cargan solos) y el **preámbulo común** de `tareas.md`, que incluye las 4 reglas de Karpathy.
- Paralelismo seguro: F1, F2 y F3a solo comparten el contrato de F0, así que corren a la vez en worktrees separados. F6 (backend) puede partir apenas se integren F1 y F3a.
- Para que un agente arranque basta con: *"Lee AGENTS.md y docs/cronograma/PLAN.md §3, y ejecuta la tarea F1 de docs/cronograma/tareas.md."*

## 7. Decisiones a confirmar con el equipo (antes o durante F0)

| # | Pregunta | Propuesta por defecto |
|---|----------|-----------------------|
| D1 | ¿El cronograma se ancla a la sección (`CIT3000_CA02`, modelo `courses/sections`) o al curso del Módulo 1 (`cursos`)? | A la sección por código, con enlace opcional a `cursos` para traer las evaluaciones |
| D2 | El horario de cátedra no tiene editor (solo ayudantía, dentro de asistencia). ¿Se guarda en `section_schedules`? | Sí: editor nuevo para el admin, sin tocar asistencia |
| D3 | ¿De dónde salen los feriados? | Seed anual versionado en el repo (fuente oficial de gob.cl). Una API pública solo como opcional, con el seed de respaldo |
| D4 | ¿Cancelar una clase en el cronograma debe afectar la asistencia? | No por ahora (asistencia está congelada). Se integra después, aparte |
| D5 | ¿Qué formato tiene el PDF de solemnes (tabla por asignatura/sección, fecha, hora)? | Se necesita un PDF de ejemplo real para F6 |
| D6 | ¿"Cursos relacionados" se definen por código de asignatura (todas las secciones) o por sección? | Por código de asignatura |
| D7 | Si el profesor editó una casilla de solemne y luego el admin publica una fecha oficial, ¿qué prevalece? | La fecha oficial, con un aviso visible al profesor |
| D8 | ¿Las columnas (Ayudantía, Eval. individuales/grupales, Laboratorios, Observaciones) son iguales para todos los cursos? | Sí en esta versión |

## 8. Riesgos

- **Rama épica larga → conflictos:** sincronizar cada semana con `staging`; cambios mínimos en archivos compartidos (`CourseHomePageEditor.tsx`, `AdminWorkspaceView.tsx`) y avisar al equipo cuando se toquen.
- **Migraciones:** coordinar su aplicación en el Supabase de staging en cada hito.
- **Cursos reales:** probar solo en el sandbox `CIT3000_CA02`.
- **IA (extracción de PDFs):** reutilizar las guardas existentes (`redactarTexto`, `aiPrivacy`, flag `AI_EXTERNAL_PROCESSING_ENABLED`). El usuario siempre revisa el resultado antes de guardar.
