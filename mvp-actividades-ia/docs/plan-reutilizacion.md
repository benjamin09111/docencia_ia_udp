# Plan: reutilizar actividades, «mi agente» y logo

Cada fase se entrega con sus pruebas automáticas y una prueba con IA real. No se empieza la siguiente sin que la
anterior funcione.

## Fase 1 · Reutilizar actividades guardadas en la app

Acción **Reutilizar** en la lista de actividades, con dos caminos:

- **Copiar tal cual** (sin IA): copia actividad, rúbrica e imágenes, en el mismo curso u otro, para editarla a mano.
- **Nueva versión con IA**: toma la actividad como base, aplica los cambios que indique el docente (o ninguno) y
  entrega un informe de qué cambió, qué se mantiene y qué revisar.

La original nunca se modifica.

**Se da por lista cuando:** la copia y la nueva versión funcionan con prueba y tarea, las imágenes sobreviven al
borrar la original, nadie puede reutilizar actividades ajenas y la nueva versión se probó con IA real.

## Fase 2 · Importar pruebas antiguas (PDF o Word)

Subir un archivo hecho fuera de la app y convertirlo en una actividad editable, que luego se puede reutilizar como en
la fase 1. Incluye validar el archivo, extraer el texto, estructurarlo con IA sin inventar lo que no está y mostrarlo
para corregir. No subir archivos con nombres, RUT ni notas de estudiantes.

Hecha: se guarda como actividad con un recuadro de avisos y se corrige con «Editar contenido».

## Fase 3 · «Mi agente»: aprender de mis pruebas

El docente marca pruebas propias (importadas o creadas) como ejemplos. De ellas se obtiene una **guía de estilo**
visible y editable (tipos de pregunta, nivel, redacción, reparto de puntajes) que el Agente de Actividades usa al
generar. No es entrenar un modelo: es barato, se puede leer, corregir y borrar. Se compara con IA real la salida con y
sin la guía.

Hecha: pantalla «Mi agente». Con IA real, la guía cambió la forma de las preguntas, el reparto de puntajes, el trato
(«usted») y las exigencias por ítem.

## Fase 4 · Logo en los documentos

Elegir el logo de PDF y Word. Por defecto el de la UDP, indicándolo en pantalla.

Hecha: se elige en «Configuración», una vez para todos los documentos, entre los de la plataforma o los propios.
