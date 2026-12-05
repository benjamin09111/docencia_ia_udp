# Aula · Actividades IA

MVP independiente para transformar un programa de curso en actividades docentes con rúbrica, generadas por agentes de IA.

## Funcionalidades

- Inicio de sesión local.
- Carga de PDF/DOCX del programa y creación del curso (extracción determinista, sin IA). **Zona protegida.**
- **Módulo de actividades** (en la página de cada curso): lista de actividades guardadas con su rúbrica.
  - **Crear**: wizard Tipo → Contenido → Rúbrica (este paso se omite en Recreativa) → agentes → se guarda automáticamente.
  - Cada actividad tiene tres partes separadas: **guía docente** (cómo aplicarla en clase; solo tipos con `guiaDocente: true` en el catálogo, hoy Recreativa; solo en pantalla, no va al PDF), **entregable del estudiante** (habla directo al alumno con todo el material: caso, preguntas, roles…; es lo que se exporta a PDF) y **rúbrica** (si el tipo la requiere; va al PDF). Las actividades del formato anterior se muestran con un aviso para eliminarlas y crearlas de nuevo.
  - Banderas por tipo en el catálogo: `pideDuracion` (Prueba, Laboratorio, Recreativa: minutos), `pideFechaEntrega` (Tarea, Investigación: fecha y hora; el sistema la agrega al PDF como última instrucción, el agente nunca escribe fechas), `consideraciones` (Tarea: normas como uso de IA o plagio, creadas por el agente según el contexto) y `encabezadoEstudiante` (Prueba: Nombre, RUT y Sección en el PDF; pendiente la plantilla oficial).
  - **Ver**: actividad completa + rúbrica, con **Descargar PDF**.
  - **Editar**: reutiliza el paso «Rúbrica» del wizard (precargado); el Agente de Rúbricas regenera la rúbrica y la actividad se mantiene.
  - **Eliminar**.

## Configuración (primera vez en una máquina)

```bash
cd mvp-actividades-ia
npm install
python -m pip install -r agents/requirements.txt   # pypdf y fpdf2
cp .env.example .env.local                          # completar SESSION_SECRET y OPENROUTER_API_KEY
npm run dev -- -p 3100
```

Abrir `http://localhost:3100` e ingresar con usuario `bmorales` / contraseña `udp2026`.

Los archivos cargados y la base SQLite (`data/activities.db`) son locales y no se versionan.

## Arquitectura del módulo de actividades

```
Next.js (UI + API)                          Python (agents/)
/courses/[id]/activities/new  ── POST /api/activities ──► activity_flow.py (JSON por stdin)
  wizard: contenido, tipo CREA,                              ├─ params.py      valida TODO lo del wizard
  modalidad, duración, rúbrica                               ├─ activity_agent.py  Agente de Actividades
                                                             ├─ rubric_agent.py    Agente de Rúbricas (recibe la actividad)
/courses/[id]/activities/[aid]  ◄── GET/PUT/DELETE ──────    ├─ schemas.py     esquema estricto + totales calculados
  editor + "Exportar PDF"       ◄── GET …/pdf ──────────     ├─ store.py       SQLite (tabla activities)
                                                             └─ pdf_export.py  PDF (fpdf2)
```

- Cada agente: rol fijo, datos del docente aislados en `<datos>`, salida JSON validada; si no cumple, se reintenta
  indicando el error; si el modelo falla, se usa el modelo de respaldo. **Nunca se inventa contenido**: si fallan, error.
- Modelo por agente en `.env.local` (`ACTIVITY_AGENT_MODEL`, `RUBRIC_AGENT_MODEL`, `FALLBACK_AGENT_MODEL`).
- Catálogo de tipos de actividad en `agents/catalog/activity_types.json` (`id`, `titulo`, `descripcion`, `instrucciones`, `requiereRubrica`):
  Prueba o Solemne, Investigación, Tarea, Laboratorio práctico (con rúbrica) y Recreativa (sin rúbrica). Recreativa trae su lista `dinamicas` (juego de roles, preguntas de reflexión, caso, lluvia de ideas, debate, share, fichas, video y reflexión, quiz, mapa conceptual, elevator pitch); las que tienen `pidePersonas: true` piden la cantidad de personas por grupo (2–15). Editar ese JSON cambia el wizard y el contexto del agente.

## Formato de la rúbrica (JSON)

```json
{
  "puntajeTotal": 40, "exigencia": 60, "puntajeAprobacion": 24,
  "niveles": [{ "id": "N1", "nombre": "Excelente", "porcentaje": 100 }, { "id": "N2", "nombre": "Insuficiente", "porcentaje": 20 }],
  "criterios": [{ "id": "c1", "nombre": "…", "descripcion": "…", "puntaje": 12, "descriptores": { "N1": "…", "N2": "…" } }]
}
```

El docente indica solo puntaje total, exigencia, cantidad de criterios y cantidad de niveles; el Agente de Rúbricas crea niveles (nombres y %), criterios y descriptores. `puntajeTotal` y `puntajeAprobacion` los calcula el servidor; el puntaje de cada celda es `puntaje × porcentaje`.

## Pruebas

```bash
npm test                 # unitarias Python: validación, inyección, agentes (LLM simulado), aislamiento, PDF
npm run test:http        # seguridad HTTP contra el servidor en ejecución (no consume IA)
                         #   requiere: TEST_USER, TEST_PASSWORD, TEST_COURSE_ID (y BASE_URL si no es :3100)
npm run test:live        # agentes reales en OpenRouter frente a intentos de manipulación (cuesta centavos)
```
