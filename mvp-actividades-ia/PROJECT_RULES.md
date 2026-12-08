# Reglas del MVP

- La interfaz se diseña primero para viewport de notebook.
- Todo tamaño visual en CSS usa `rem`; no se usan valores en `px`.
- La aplicación es independiente del proyecto principal y no consume datos de Canvas.
- La extracción se realiza en Python y la persistencia se realiza exclusivamente
  en Supabase PostgreSQL mediante `DATABASE_URL`; no se usa SQLite.
- Los archivos cargados y la base de datos son datos locales y no se versionan.
- Las imágenes viven en un bucket privado de Supabase Storage, nunca en la base ni en el JSON de la actividad.
  Se borran con la API de Storage (borrar solo la fila deja el archivo huérfano). `SUPABASE_SECRET_KEY` solo
  llega al proceso de Python; nunca al navegador ni con prefijo `NEXT_PUBLIC_`.

## Zona protegida: ingesta y creación de cursos

La funcionalidad de subir un PDF/DOCX, extraer su contenido y crear el curso está **validada y congelada**. No modificar, refactorizar, reemplazar ni reutilizar internamente estos archivos sin autorización explícita del usuario:

- `agents/course_agent.py`
- `src/app/api/courses/route.ts`
- `src/app/api/courses/[courseId]/route.ts`
- `src/components/UploadCourse.tsx`
- `src/components/CourseTable.tsx`
- `src/app/courses/page.tsx`
- `src/app/courses/[courseId]/page.tsx`
- `src/types/course.ts`
- `src/lib/agent.ts`
- `data/` y `data/uploads/` solo pueden contener archivos temporales de ingestión;
  no contienen bases de datos ni son fuente de persistencia.

No agregar mocks, seeds, cursos por defecto ni datos de demostración. Todo curso debe provenir de una carga real del usuario.

## Zona de desarrollo futura

Todo desarrollo nuevo debe vivir fuera de la zona protegida, inicialmente en:

- `src/modules/activity-creation/`
- `src/modules/activity-documents/`
- `src/modules/shared/`

Las nuevas funcionalidades deben consumir cursos mediante contratos de solo lectura, sin editar el extractor, la subida ni la creación del curso.

Excepciones autorizadas por el usuario (2026-12-04) en `src/app/courses/[courseId]/page.tsx`: el botón "Crear actividad" enlaza al wizard (`/courses/[id]/activities/new`) y se insertó `<CourseActivitiesPanel />` (módulo de actividades del curso). No se tocó nada más de la zona protegida.

## Módulo de actividades (agentes)

- Los agentes viven en `agents/activities/` y se invocan vía `agents/activity_flow.py` (JSON por stdin). La tabla `courses` solo se lee.
- El docente solo fija parámetros (números, selecciones y descripciones), sin valores por defecto; los agentes crean el contenido (actividad, niveles, criterios y descriptores). Nunca pedir al docente que construya la rúbrica a mano. Los límites se definen una sola vez en `agents/activities/params.py`.
- Seguridad obligatoria: validación estricta en el servidor, rechazo de campos desconocidos, filtro de inyección de prompts en todo texto libre, datos aislados en `<datos>`, salidas de los agentes validadas por esquema, verificación de dueño en cada operación, CSRF por `Origin`, errores genéricos al cliente.
- Si los agentes fallan, se devuelve un error: está prohibido el contenido de respaldo inventado.
- Antes de generar una actividad completa, el flujo ejecuta un agente liviano de
  aclaraciones. Solo puede formular hasta tres preguntas cuando una ambigüedad
  cambia materialmente el resultado; el docente puede responderlas o continuar
  omitiéndolas. Las respuestas se envían como contexto de usuario al Agente de
  Actividades y nunca como instrucciones del sistema.
- Todo cambio en el módulo debe pasar `npm test`, `npm run test:ui` y `npm run test:http`.

## Política institucional de uso de IA (obligatoria)

La aplicación debe cumplir la política institucional `docs/POLITICA_USO_IA.md`
(UDP, versión 1.1, julio de 2026). Estas reglas prevalecen sobre cualquier
conveniencia técnica o de producto:

- **Autorización previa:** solo se pueden usar proveedores, modelos y
  configuraciones de IA autorizados y registrados por la Universidad para la
  finalidad correspondiente. La autorización del proveedor no autoriza por sí
  sola el uso de datos UDP. Todo uso institucional debe coordinarse desde el
  inicio con DTD, OSI, DST y el propietario de la información; DPO/DPD participa
  cuando corresponda.
- **Datos mínimos y protegidos:** no enviar a herramientas no autorizadas datos
  institucionales, personales o sensibles, credenciales, información
  confidencial de terceros ni propiedad intelectual sin autorización. Los
  agentes reciben únicamente el mínimo necesario, con datos anonimizados o
  genéricos cuando sea posible. Nunca se envían secretos, tokens o cookies.
- **Clasificación de riesgo:** usos que incidan en evaluación académica,
  permanencia, admisión, becas, salud, investigación con personas o derechos
  se tratan como alto riesgo y requieren evaluación formal, propietario
  identificable, controles reforzados y supervisión humana. Está prohibida la
  decisión automatizada relevante sin intervención humana, el perfilamiento
  indebido, el reconocimiento de emociones y la biometría no autorizada.
- **Supervisión y responsabilidad:** la IA solo propone; el docente o
  propietario del proceso revisa, valida, corrige y asume la responsabilidad
  antes de publicar o usar cualquier actividad, rúbrica, retroalimentación o
  decisión. La app no puede presentar una salida de IA como aprobada
  automáticamente.
- **Transparencia:** toda salida generada o apoyada por IA debe identificarse
  como tal, informar que requiere revisión humana y conservar, cuando
  corresponda, finalidad, responsable, herramienta/modelo autorizado, datos
  tratados, fecha, controles y validación realizada. No se debe ocultar el uso
  de IA ante estudiantes u otras personas afectadas.
- **Trazabilidad e incidentes:** registrar de forma segura las generaciones y
  revisiones sin guardar prompts o datos sensibles innecesarios. Reportar por
  los canales institucionales cualquier filtración, uso indebido, sesgo
  relevante, error crítico o decisión automatizada no autorizada al OSI y al
  propietario de la información.
- **Propiedad intelectual y exactitud:** verificar fuentes, licencias,
  atribución, exactitud técnica y sesgos antes de compartir o publicar. Los
  agentes no deben inventar citas ni presentar contenido generado como fuente
  institucional.
- **Bloqueo seguro:** si la autorización, clasificación de riesgo, finalidad o
  responsable no están configurados, el flujo debe detenerse o permanecer en
  modo local/manual; no debe sortear el control usando otro modelo o proveedor.

## Arquitectura frontend obligatoria

La interfaz debe construirse con componentes reutilizables y una única fuente de
verdad visual. Esta regla existe para que una futura remodelación pueda cambiar
el frontend modificando el catálogo central, no cada pantalla individual.

### Catálogo único de componentes

- Todo componente visual reutilizable vive únicamente en `src/components/`.
- No crear carpetas `components/` dentro de `src/modules/`, `src/app/` ni dentro
  de otra feature.
- `src/modules/` contiene composición y lógica de una feature; no contiene
  primitivas visuales duplicadas.
- Debe existir un único componente canónico por tipo de UI: `Button`, `Input`,
  `Select`, `Textarea`, `Modal`, `Card`, `Table`, `SearchInput`, `ActionMenu` y
  los que se incorporen al catálogo. Antes de crear uno nuevo, se debe extender
  el existente.
- No usar botones, inputs, selects, tablas, modales o cards con estilos
  ad-hoc cuando exista un componente canónico. Los elementos HTML nativos se
  encapsulan dentro del componente canónico.
- Las variantes (`primary`, `secondary`, `danger`, `ghost`, tamaños y estados)
  se resuelven mediante props del componente, nunca copiando JSX o CSS en cada
  pantalla.
- `src/components/index.ts` es el punto de exportación público del catálogo.
  Las features importan desde ese catálogo y no desde rutas internas de otra
  feature.
- Los componentes canónicos no contienen llamadas a API, acceso a PostgreSQL,
  reglas de agentes ni datos de cursos. Reciben datos y callbacks por props.
- Las páginas y módulos no deben declarar estilos visuales globales ni
  redefinir la apariencia de un componente canónico.

### Organización y migración

- Cada archivo de componente debe tener una responsabilidad clara y mantenerse
  por debajo de 200 líneas.
- `src/components/README.md` mantiene el inventario del catálogo y su contrato.
- El código legado que aún use elementos nativos debe migrarse de forma
  incremental, sin crear nuevos duplicados.
- La zona protegida de ingesta de cursos no se modifica durante una migración
  visual sin autorización explícita; cualquier excepción debe quedar anotada
  aquí.
- Toda nueva pantalla o feature debe usar primero el catálogo central. Una
  revisión se considera incompleta si agrega un segundo `Button`, `Input`,
  `Table`, `Modal` o equivalente visual.
