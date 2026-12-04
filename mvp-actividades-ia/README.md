# Aula · Actividades IA

MVP independiente para transformar un programa de curso en contexto utilizable para actividades docentes.

## Primera iteración

- Inicio de sesión local.
- Carga de PDF de curso.
- Extracción determinista con Python y `pypdf`.
- Creación del curso en SQLite, aislado por usuario.
- Tabla de cursos y detalle del contexto extraído.

## Ejecutar

```bash
cd mvp-actividades-ia
npm run dev
```

Abrir `http://localhost:3000` e ingresar con:

- Usuario: `bmorales`
- Contraseña: `udp2026`

Los archivos cargados y la base local se crean en `data/` y no se versionan. Para producción, se debe definir `SESSION_SECRET` como un secreto seguro y sustituir el acceso local por un proveedor de autenticación.
