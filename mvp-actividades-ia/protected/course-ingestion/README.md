# Funcionalidad protegida: ingesta de cursos

Esta carpeta documenta el límite de una funcionalidad validada y congelada.

## Estado

**LISTA Y PROTEGIDA.** El flujo de carga de PDF/DOCX, extracción determinista con Python y creación del curso en Supabase PostgreSQL ya fue probado y no debe modificarse sin autorización explícita.

## Regla

Las actividades futuras —wizard, editor, rúbricas, exportación y agentes— deben construirse en módulos separados y leer el curso existente. No se deben introducir cambios en la ingesta para resolver necesidades de esos módulos.

Consulta `../../PROJECT_RULES.md` para la lista completa de archivos protegidos.
