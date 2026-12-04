# Cronograma — Paquetes de tareas para agentes (Orca)

Cada paquete es autocontenido. Se entrega a un agente junto con el **preámbulo común**.
Plan, contrato de tipos y decisiones: [`PLAN.md`](./PLAN.md).

---

## Preámbulo común (pegar al inicio de cada agente)

```
Eres un agente implementador en el repo docencia_ia_udp (Next.js 16, React 19, TypeScript, Supabase, vitest).
Antes de escribir código lee AGENTS.md (reglas obligatorias) y docs/cronograma/PLAN.md §3 (contrato y arquitectura).

Forma de trabajar:
1. Piensa antes de codear. Si algo es ambiguo, detente y pregunta; no inventes supuestos.
2. Simplicidad primero. Escribe el mínimo código que cumpla los criterios; nada especulativo ni "por si acaso".
3. Cambios quirúrgicos. Toca solo los archivos de tu paquete. No refactorices ni reformatees código ajeno.
4. Orientado a objetivos. Terminas solo cuando cada criterio de aceptación se verifica con un comando o una prueba.

Restricciones del repo:
- Máximo 200 líneas por archivo .tsx. Tres capas: components / types+utils (lógica pura) / services+app/api (I/O).
- PROHIBIDO tocar el módulo de asistencia (src/components/modules/teacher/attendance/, public-attendance/,
  attendanceStore.ts, usePublicAttendanceCheckin.ts, AdminSectionScheduleEditor.tsx, tabla class_sessions)
  y los datos de los cursos reales (CIT3203_*, CIT2206_CA01, CIT3100_CA02). Prueba solo en el sandbox CIT3000_CA02.
- Migraciones SQL idempotentes (IF NOT EXISTS), RLS activo y acceso solo para service_role
  (copia el patrón de supabase/migrations/20261118_modulo1_gestion_calificaciones.sql).
- Rutas API: sesión obligatoria, validación con zod y errores sanitizados (patrón de src/app/api/gestion/ y src/lib/server/gestionAcceso.ts).
- UI solo con los componentes canónicos Canvas (CanvasButton, CanvasModal, CanvasActionMenu, CanvasInput, CanvasTable...).
- Nunca commitees .env, RUT, correos ni datos personales (el CI corre security:scan).

Commits (obligatorio):
- Sigue la lista "Commits" de tu tarea, en orden: UN commit por paso, nunca todo junto al final.
- Antes de cada commit: npm test && npx tsc --noEmit. Cada commit debe compilar y pasar los tests.
- Agrega solo los archivos de ese paso (git add <archivos>, nunca git add . a ciegas).
- Mensaje: tipo(cronograma): descripción corta en español, en minúscula. Tipos: feat, fix, test, refactor, chore, docs.
- El mensaje es solo esa línea (más un cuerpo breve si hace falta). Sin trailers Co-authored-by, sin "Generated with/by",
  sin emojis, sin nombres de herramientas o modelos.
- No hagas push ni abras PR: al terminar, avisa con la lista de commits (git log --oneline feat/cronograma..HEAD)
  y la checklist de criterios marcada. Antes de avisar corre también npm run security:scan.
Si fallas 2 veces seguidas en la verificación, o necesitas tocar un archivo fuera de tu paquete: detente y repórtalo.
```

---

## F0 — Contrato y base · rama `feat/cronograma-f0-contrato` · rol: backend

**Objetivo:** dejar el contrato común para que F1, F2 y F3a puedan trabajar en paralelo.

- Crear `src/types/cronograma.ts` copiando **exactamente** el contrato de PLAN.md §3.2.
- Crear `supabase/migrations/2026MMDD_cronograma_base.sql` con las tablas de PLAN.md §3.3: `calendario_eventos`, `programa_contenidos`, `cronogramas`, `cronograma_semanas`, `cronograma_sesiones`, `solemnes_publicaciones`. Con índices por `seccion` y `periodo`.
- Crear `src/services/cronograma/mapeos.ts` (fila de BD ↔ tipo de dominio), siguiendo `src/services/gestion/mapeos.ts`.

**Criterios de aceptación**
- [ ] `npx tsc --noEmit` pasa.
- [ ] La migración se puede ejecutar dos veces seguidas sin error.
- [ ] Hay tests de ida y vuelta para los mapeos.

**Commits**
1. `feat(cronograma): agregar tipos de dominio del cronograma`
2. `feat(cronograma): agregar migración de tablas base`
3. `feat(cronograma): agregar mapeos entre filas y tipos`
4. `test(cronograma): cubrir mapeos de ida y vuelta`

---

## F1 — Calendario institucional y feriados · `feat/cronograma-f1-calendario` · rol: backend · (R2, R3, R11)

- `scripts/cronograma/seed-calendario-2026.mjs`: lee `udp_2026.md` y genera los `EventoCalendario` del periodo `2026-2` (inicio y fin de clases, recesos, suspensiones con `horaDesde`, semanas de solemnes con `aproximada: true`, exámenes). La lógica de parseo va en `src/utils/cronograma/parsearCalendarioUdp.ts` (pura y testeada); el script solo hace I/O.
- `src/constants/feriadosChile2026.ts`: feriados oficiales 2026 con `fuente: "feriados_oficiales"`. Cada fecha se verifica contra la fuente oficial (gob.cl); deja la URL en un comentario.
- `src/services/cronograma/calendarioRepository.ts`: listar eventos por periodo (filtrando por `codigoAsignatura` o globales) y hacer upsert.
- `GET /api/cronograma/calendario?periodo=2026-2` (cualquier usuario con sesión).

**Criterios de aceptación**
- [ ] Tests del parser con extractos reales de `udp_2026.md`: receso, feriado, suspensión parcial e inicio de clases.
- [ ] Las semanas de solemnes quedan con `aproximada = true`.
- [ ] La API responde 401 sin sesión.

**Commits**
1. `feat(cronograma): parsear calendario académico udp`
2. `test(cronograma): casos de receso, feriado y suspensión parcial`
3. `feat(cronograma): agregar feriados oficiales 2026`
4. `feat(cronograma): script de carga del calendario 2026-2`
5. `feat(cronograma): repositorio de eventos del calendario`
6. `feat(cronograma): endpoint de consulta del calendario`

---

## F2 — Programa del curso y horarios · `feat/cronograma-f2-programa` · rol: backend + UI chica · (R4, R5)

- **Horarios:** `src/services/cronograma/horariosRepository.ts` → `obtenerBloques(seccion): BloqueHorario[]`. Lee `section_schedules`; si no hay filas, usa `sections.horario_catedra_*` en modo solo lectura.
- **Editor de cátedra para el admin:** nuevo `src/components/modules/admin/AdminCatedraScheduleEditor.tsx`. Permite N bloques de cátedra (día, inicio, fin, sala), guarda en `section_schedules` vía `PUT /api/cronograma/horarios/[seccion]` (solo admin). Se monta en la vista de curso del admin, al lado del editor actual, **sin modificar el editor actual**.
- **Contenidos del programa:** nuevo `prompts/extraer-contenidos.system.md` (JSON estricto: `{ "unidades": [{ "nombre": string, "temas": [{ "titulo": string, "sesiones_estimadas": number }] }] }`). Nuevo `src/services/cronograma/extraerContenidos.ts`, que reutiliza `extraerTextoPdf`, `prepararTextoProgramaParaIa` y el cliente de IA del Módulo 1. Validación con zod y un reintento con el prompt de corrección.
- `POST /api/cronograma/contenidos/extraer` (profesor o admin) devuelve un **borrador sin guardar**. `PUT /api/cronograma/contenidos/[seccion]` guarda la lista ya revisada.
- UI mínima para revisar, editar, reordenar y confirmar la lista de contenidos antes de guardarla.

**Criterios de aceptación**
- [ ] Tests del parseo de la respuesta de la IA (válida, inválida y reintento) sin llamar a la red.
- [ ] Sin `AI_EXTERNAL_PROCESSING_ENABLED`, la extracción devuelve un borrador vacío con su motivo (no falla).
- [ ] Un profesor no puede llamar al `PUT` de horarios (403).

**Commits**
1. `feat(cronograma): leer bloques de horario por sección`
2. `feat(cronograma): endpoint para guardar horario de cátedra`
3. `feat(cronograma): editor de horario de cátedra en vista admin`
4. `feat(cronograma): prompt de extracción de contenidos del programa`
5. `feat(cronograma): extraer contenidos del programa con validación`
6. `test(cronograma): parseo de respuesta de extracción de contenidos`
7. `feat(cronograma): endpoints de borrador y guardado de contenidos`
8. `feat(cronograma): revisión de contenidos antes de guardar`

---

## F3a — Motor de generación · `feat/cronograma-f3a-motor` · rol: backend · (R6, R11)

- Implementar en `src/utils/cronograma/` las funciones de PLAN.md §3.4 (un archivo por función, más `index.ts`). Sin I/O ni fechas implícitas: `hoy` siempre entra como parámetro. Fechas en `YYYY-MM-DD`, sin zonas horarias.
- Fixture: `src/utils/cronograma/__fixtures__/periodo-2026-2.ts`, con eventos de ejemplo y dos secciones: una con 2 cátedras semanales (martes y viernes) y otra con 1 (miércoles).

**Criterios de aceptación (tests en vitest)**
- [ ] Una semana de receso genera una fila especial y 0 sesiones programadas.
- [ ] Un feriado en día de cátedra deja la sesión en `sin_clases` con su motivo, y el contenido pasa a la siguiente.
- [ ] Una suspensión parcial desde las 13:00 afecta solo a los bloques que empiezan a esa hora o después.
- [ ] Con más contenidos que sesiones se emite un aviso; con menos, las sesiones sobrantes quedan como "Repaso / por definir".
- [ ] La semana de solemnes queda como `especial` con `aproximada: true` cuando el evento es aproximado.
- [ ] `fusionarEdiciones` conserva las celdas `editadoManual` y los `camposEditados`.
- [ ] `cancelarSesion` con `correrContenidos: true` desplaza solo los contenidos no editados; con `false` no desplaza nada.
- [ ] `semanaActual` funciona antes, durante y después del periodo.

**Commits** (cada uno con su función y sus tests)
1. `feat(cronograma): calcular días lectivos del periodo`
2. `feat(cronograma): generar sesiones según bloques de cátedra`
3. `feat(cronograma): asignar contenidos a sesiones`
4. `feat(cronograma): marcar evaluaciones y semanas especiales`
5. `feat(cronograma): agrupar sesiones por semana`
6. `feat(cronograma): preservar ediciones al regenerar`
7. `feat(cronograma): cancelar sesión con opción de correr contenidos`
8. `feat(cronograma): calcular semana actual`

---

## F3b — API y vista dinámica · `feat/cronograma-f3b-vista` · rol: frontend + API · (R1, R6) · **cierra M1**

- `src/services/cronograma/cronogramaRepository.ts`: obtener, guardar y versionar.
- `POST /api/cronograma/[seccion]/generar` junta calendario, bloques, contenidos y evaluaciones, corre el motor, fusiona con lo anterior y guarda. `GET /api/cronograma/[seccion]` lo devuelve.
- Hook `src/hooks/useCronograma.ts` (cargar, generar, estado de carga y errores).
- Refactor de `CourseCronogramaView.tsx` y `CronogramaTableRow.tsx`:
  - Mismas clases y colores (filas especiales: receso ámbar, solemnes azul, exámenes esmeralda; cabecera ámbar).
  - Columnas de cátedra dinámicas: `"{Día} (Cátedra N)"` según los bloques.
  - Semestre y docentes salen de los datos (nada hardcodeado).
  - Insignia "fecha aprox." cuando `especial.aproximada`.
  - Se mantienen el filtro "Solo evaluaciones" y "Descargar PDF" (impresión).
  - Se elimina el uso de `localStorage` y de `INITIAL_CRONOGRAMA_ROWS`.
- Botón "Generar cronograma" cuando todavía no existe uno.

**Criterios de aceptación**
- [ ] En `CIT3000_CA02`, generar produce una tabla visualmente igual a la actual (comparar con captura de pantalla), con fechas reales.
- [ ] Ningún `.tsx` supera las 200 líneas.
- [ ] `npm run build` pasa (solo en este paquete, porque cierra hito).

**Commits**
1. `feat(cronograma): repositorio de cronogramas`
2. `feat(cronograma): endpoints para generar y obtener cronograma`
3. `feat(cronograma): hook para cargar y generar el cronograma`
4. `refactor(cronograma): columnas de cátedra dinámicas en la tabla`
5. `refactor(cronograma): vista conectada a la api sin datos fijos`
6. `feat(cronograma): insignia de fecha aproximada`
7. `chore(cronograma): eliminar datos fijos y almacenamiento local antiguos`

---

## F4 — Edición del profesor y cancelación · `feat/cronograma-f4-edicion` · rol: frontend + API · (R7, R8, R9)

- Modo edición: cualquier celda es editable (sesiones y campos de semana). Al guardar se marca `editadoManual` o `camposEditados`, y la celda muestra un indicador discreto con la acción "Restaurar sugerencia".
- Cancelar clase: `CanvasActionMenu` (⋮) en cada celda de sesión → `CanvasModal` con el motivo (obligatorio) y la casilla "Correr contenidos a las siguientes clases". La celda cancelada se ve tachada y gris, con el motivo. Incluye la acción "Reactivar clase".
- Botón "Regenerar" que conserva las ediciones; antes de aplicar muestra cuántas celdas cambiarían.
- `PATCH /api/cronograma/[seccion]` validado con zod. Permisos: el profesor de la sección y el admin editan; el ayudante solo lee. Se guarda `updated_by`.

**Criterios de aceptación**
- [ ] Editar, recargar la página y el cambio persiste.
- [ ] Regenerar no pisa las celdas editadas.
- [ ] Cancelar con y sin correr contenidos se comporta según los tests de F3a.
- [ ] Un ayudante recibe 403 al hacer `PATCH`.

**Commits**
1. `feat(cronograma): endpoint de edición con permisos por rol`
2. `feat(cronograma): edición de celdas con marca de edición manual`
3. `feat(cronograma): restaurar sugerencia de una celda`
4. `feat(cronograma): cancelar y reactivar clase`
5. `feat(cronograma): regenerar conservando ediciones`

---

## F5 — Página de inicio y dashboard · `feat/cronograma-f5-inicio` · rol: frontend · (R10) · **cierra M2**

- Extraer el subtab de cronograma de `homepage/CourseHomePageEditor.tsx` a `homepage/CourseHomePageCronogramaSection.tsx`. Ahora lee `useCronograma` en modo solo lectura y trae el enlace "Editar en Cronograma". Se quita la copia aparte del cronograma en `courseFrontPageService.ts` (o se mapea desde la fuente única).
- El HTML que se publica en Canvas incluye el cronograma actualizado.
- `DashboardScheduleProgressSection.tsx`: se elimina `currentWeekNumber = 8` y se usa `semanaActual(cron, hoy)`. Las clases realizadas y programadas salen del cronograma.

**Criterios de aceptación**
- [ ] Una edición en el cronograma se ve en la página de inicio y en el dashboard sin pasos extra.
- [ ] `CourseHomePageEditor.tsx` queda más corto que antes (no crece).
- [ ] `npm run build` pasa.

**Commits**
1. `refactor(cronograma): extraer sección de cronograma de la página de inicio`
2. `feat(cronograma): página de inicio lee el cronograma real`
3. `feat(cronograma): incluir cronograma en la portada publicada en canvas`
4. `feat(cronograma): semana actual y avance reales en el dashboard`

---

## F6 — Admin: calendario y PDF de solemnes · `feat/cronograma-f6-solemnes-pdf` · rol: backend + frontend · (R12, R11) · **cierra M3**

**Requiere D5 resuelto** (PDF de ejemplo real, sin datos personales, en `src/utils/cronograma/__fixtures__/`).

- Pestaña de admin "Calendario académico": listar, crear, editar y eliminar eventos del periodo (reutiliza `calendarioRepository`).
- Subir PDF de solemnes: `POST /api/admin/cronograma/solemnes/extraer` (solo admin, límite de tamaño como en el Módulo 1) → texto con `extraerTextoPdf` → parser (determinista si el PDF es tabular; si no, IA con `prompts/extraer-solemnes.system.md` y zod) → **vista previa**: asignatura, sección, fecha, hora y estado de coincidencia (encontrado / no encontrado / ambiguo).
- Confirmar → `POST /api/admin/cronograma/solemnes/publicar`: upsert de los eventos `solemne` con `aproximada: false` y `fuente: "pdf_solemnes"`, registro en `solemnes_publicaciones` y regeneración de los cronogramas afectados (según D6). Las celdas de solemne editadas por el profesor se actualizan y se le muestra un aviso (D7).
- Idempotente: volver a subir el mismo PDF no duplica nada.

**Criterios de aceptación**
- [ ] Tests del parser con el PDF de ejemplo.
- [ ] Publicar actualiza todos los cronogramas de las secciones relacionadas y ninguno más.
- [ ] Un profesor recibe 403 en ambas rutas.
- [ ] La insignia "fecha aprox." desaparece en las solemnes ya publicadas.
- [ ] `npm run build` pasa.

**Commits**
1. `feat(cronograma): pestaña de calendario académico en admin`
2. `feat(cronograma): extraer fechas de solemnes desde pdf`
3. `test(cronograma): parser del pdf de solemnes`
4. `feat(cronograma): vista previa de solemnes con coincidencias`
5. `feat(cronograma): publicar solemnes y actualizar cronogramas relacionados`
6. `feat(cronograma): aviso al profesor por cambio de fecha oficial`
