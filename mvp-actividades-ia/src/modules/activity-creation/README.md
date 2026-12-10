# Módulo de creación de actividades

Wizard de 3 pasos (contenido → tipo de actividad CREA → rúbrica). Consume el curso como dato de solo lectura y envía la solicitud a `POST /api/activities`, que ejecuta el Agente de Actividades y el Agente de Rúbricas (`agents/activities/`).

## Preguntas, pesos y rúbrica (Prueba, Tarea, Laboratorio)

- Paso **Contenido**: se indica siempre cuántas preguntas tendrá (`QuestionsFields`); la IA crea exactamente esa cantidad. Creación «detallada» agrega una indicación por pregunta.
- Paso **Rúbrica**: una fila por pregunta (nunca menos) más las filas extra que sume el docente (`QuestionWeights`). El docente da el **peso en %** de cada fila y todo suma 100 %.
  Los puntos los calcula el código sobre el total (siempre 60 en «nota»; en «décimas», el máximo elegido): `weightMath.ts` en pantalla y `agents/activities/weights.py` en el servidor, con la misma cuenta.
- Columnas por defecto: 3 (Alto, Medio, Bajo); se pueden pedir más.
- El servidor fija los puntos de cada pregunta de una prueba y de cada criterio de la rúbrica; el modelo solo redacta.
- Investigación y Recreativa no usan estas reglas.
- Tarea y Laboratorio generan, igual que la Prueba, una **pauta** (respuesta esperada por pregunta) descargable en PDF o Word para el docente.
