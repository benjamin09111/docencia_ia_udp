# Reglas del MVP

- La interfaz se diseña primero para viewport de notebook.
- Todo tamaño visual en CSS usa `rem`; no se usan valores en `px`.
- La aplicación es independiente del proyecto principal y no consume datos de Canvas.
- La extracción y persistencia inicial del curso se realizan en Python con SQLite.
- Los archivos cargados y la base de datos son datos locales y no se versionan.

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
- `data/` y `data/uploads/`

No agregar mocks, seeds, cursos por defecto ni datos de demostración. Todo curso debe provenir de una carga real del usuario.

## Zona de desarrollo futura

Todo desarrollo nuevo debe vivir fuera de la zona protegida, inicialmente en:

- `src/modules/activity-creation/`
- `src/modules/activity-documents/`
- `src/modules/shared/`

Las nuevas funcionalidades deben consumir cursos mediante contratos de solo lectura, sin editar el extractor, la subida ni la creación del curso.
