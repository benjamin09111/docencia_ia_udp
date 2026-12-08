# Plan de imágenes y actividades multimodales

## Estado (8 de diciembre de 2026)

Hecho en `mvp-actividades-ia/`: subida a bucket privado con validación y sin metadatos, imágenes en pantalla, PDF y
Word, descripción, leyenda, tamaño y numeración, ilustraciones y diagramas con IA, y preguntas a partir de una imagen.

No construido todavía: biblioteca de imágenes por curso, miniaturas, antivirus, registro de aprobación humana en
pruebas, advertencias de licencia en el editor y bloques de texto e imagen intercalados (hoy las imágenes van al
final del enunciado de cada problema o pregunta).

## Objetivo

Permitir que una actividad incluya imágenes subidas por el docente o generadas
por IA, y que los agentes puedan analizarlas para crear preguntas, casos,
diagramas y material visual exportable a PDF y Word.

## Principios

- La IA propone; el docente revisa y aprueba antes de publicar.
- Las imágenes se almacenan como assets privados, nunca dentro de SQLite como
  Base64 ni incrustadas directamente en el JSON de la actividad.
- Cada asset debe tener propietario, curso, actividad, hash, MIME validado,
  tamaño, licencia/origen, texto alternativo y ubicación en el documento.
- No procesar datos personales, sensibles o material con derechos restringidos
  sin autorización.
- Las imágenes generadas o analizadas por IA deben identificarse y quedar
  trazables.

## Fases

### 1. Assets subidos por el docente

- Buckets privados en Supabase Storage, S3, R2 o equivalente.
- Tipos iniciales: PNG, JPEG y WebP; bloquear SVG al comienzo.
- Límite de tamaño, validación MIME real, dimensiones máximas y antivirus.
- Eliminar EXIF, crear miniaturas y calcular hash.
- URLs firmadas y control de acceso por usuario, institución, curso y actividad.
- Biblioteca de imágenes reutilizables por curso.

### 2. Modelo de documento multimodal

Reemplazar progresivamente el supuesto de texto continuo por bloques ordenados:

`texto → imagen → texto → tabla → imagen`

Cada imagen tendrá `assetId`, `alt`, `caption`, tamaño y posición. El PDF y el
DOCX deben renderizar el mismo documento lógico.

### 3. Edición y experiencia docente

- Subir imagen desde el computador.
- Previsualizarla en la actividad.
- Insertarla después de un enunciado o dentro de una pregunta.
- Editar caption, texto alternativo, tamaño y posición.
- Reemplazar o eliminar sin romper la actividad.
- Mostrar advertencias de licencia y accesibilidad.

### 4. Agente de visión

Crear una interfaz desacoplada `IVisionAnalysisProvider` para:

- describir una imagen;
- leer gráficos y tablas;
- distinguir observación de inferencia;
- declarar incertidumbre;
- detectar texto ilegible;
- devolver datos estructurados que el Agente de Actividades pueda usar.

No debe inventar valores que no sean visibles.

### 5. Agente de generación de imágenes

Crear una interfaz `IImageGenerationProvider`, independiente del Agente de
Actividades. Este recibe solicitudes estructuradas con objetivo, estilo,
ubicación, restricciones y texto alternativo. OpenRouter puede evaluarse como
router experimental, sujeto a autorización institucional, privacidad,
retención, derechos y condiciones de entrenamiento.

### 6. Preguntas basadas en imágenes

Flujo recomendado:

1. Docente sube o solicita una imagen.
2. Agente visual entrega observaciones y advertencias.
3. Agente de Actividades propone preguntas.
4. Docente revisa imagen, análisis, preguntas y pauta.
5. Se exporta la versión aprobada.

En pruebas y solemnes debe quedar registro de la aprobación humana.

## Prioridad de inversión

1. Storage privado, permisos, metadata y trazabilidad.
2. Inserción segura en PDF/DOCX.
3. Editor visual y biblioteca de assets.
4. Análisis de gráficos y diagramas.
5. Generación de imágenes.
6. Evaluación de modelos, sesgos, accesibilidad y calidad.

## Fuera de alcance inicial

- Entrenar un modelo propio.
- Procesar rostros o biometría.
- Generar imágenes con personas reales sin autorización.
- Tomar decisiones académicas automáticamente.
