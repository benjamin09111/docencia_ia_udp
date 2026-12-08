# Recomendaciones y pendientes

Actualizado: 8 de diciembre de 2026. Marcar o borrar cada punto cuando se resuelva.

## Antes de que la use otro docente

| Tema | Recomendación |
|---|---|
| Política de IA UDP | Coordinar con DTD y OSI qué proveedores y modelos quedan autorizados (`docs/POLITICA_USO_IA.md`). `AI_POLICY_*` en `.env.local` solo declara responsable y finalidad; no es la autorización. Las imágenes también se envían al proveedor. |
| Datos en imágenes | No subir capturas con nombres, RUT, notas, correos o caras de estudiantes. Solo imágenes propias o con licencia de uso. |
| Revisión humana | Revisar siempre actividades, rúbricas, diagramas, ilustraciones y preguntas propuestas antes de entregarlas. |
| Supabase Free | El proyecto se pausa tras 1 semana sin uso, no tiene respaldos automáticos y da 1 GB de archivos y 500 MB de base. Para uso real: plan Pro (desde US$ 25/mes) o respaldo propio de la base **y** del bucket `activity-images`. |
| Cuentas | Siguen en `data/users.json`, local a un computador. Moverlas a la base (o Supabase Auth) antes de publicar la app. |
| Destino de despliegue | Sin definir. Node llama a Python, así que el servidor necesita ambos. Revisar también el pooler de Supabase: la conexión directa es solo IPv6. |

## Mejoras técnicas

| Tema | Detalle |
|---|---|
| Páginas lentas (2–6 s) | Cada operación abre una conexión nueva (cerca de 1 s). Conviene un pooler o un proceso Python persistente. |
| Datos antiguos | `data/activities.db` (1 curso, 11 actividades) no se migró a Supabase. Decidir si se migra o se descarta. |
| Diagramas | No se editan caja por caja: se pide otro. Los muy densos o con flechas de ida y vuelta se ven apretados. |
| Imágenes | Solo van dentro de un problema o pregunta, no en la portada ni en la introducción. |
| Referencias a figuras | Las figuras se numeran solas. Si se reordenan o quitan imágenes, revisar las preguntas que citan «Figura N». |
| Pruebas con varias figuras | Pueden alargar el documento y separar las partes del enunciado. Usar tamaño «pequeña» o «mediana». |
| Pruebas escritas | Falta decidir si la prueba lleva recuadros para responder. |

## Importación de archivos

- Revisar siempre contra el original, sobre todo código, tablas y fórmulas: la extracción de PDF puede desordenarlos.
- No importa imágenes ni lee PDF escaneados (haría falta OCR o el agente de visión).
- El control de RUT es una red de seguridad, no detecta nombres: el docente debe quitar los datos de estudiantes.

## Mi agente

- Leer la guía después de crearla y borrar las reglas que no representen tu forma de evaluar.
- Con ejemplos de una sola prueba, la guía copia rasgos puntuales: usar dos o tres.
- Volver a aprender reemplaza la guía, incluidas las correcciones hechas a mano.
- Se aplica al crear y regenerar, no a «versión nueva con IA» (esa ya parte de una actividad tuya).

## Logo

- El logo se aplica al descargar: cambiarlo en Configuración afecta también a actividades antiguas.
- El logo de la UDP es una marca de la universidad: antes de ofrecer la plataforma a otras instituciones o venderla,
  pedir autorización y mostrarlo solo a cuentas UDP.
- El texto «Facultad de Ingeniería y Ciencias» es fijo (`agents/catalog/institution.json`).

## Costos y modelos

- No subir `ACTIVITY_DAILY_LIMIT` (25) ni `IMAGE_DAILY_LIMIT` (10) sin revisar el saldo en OpenRouter.
- Mantener el modelo de texto de respaldo en otro proveedor: cubre caídas del principal.
- Preferir diagrama antes que ilustración cuando haya texto o relaciones exactas.
- Repetir `docs/informe-imagenes.md` si cambian los precios o aparecen modelos nuevos.

## No recomendado

- Alojar imágenes en servicios de enlace público: cualquiera con el enlace las ve y una prueba podría filtrarse.
- Guardar imágenes dentro de la base de datos o del JSON de la actividad.
- Borrar filas de `activity_images` por SQL: el archivo queda huérfano en Storage.

## Por verificar a mano

- Recorrido con el navegador: subir una imagen, crear ilustración y diagrama, proponer preguntas, guardar.
- Abrir el Word exportado en Microsoft Word y revisar tamaños y saltos de página.
