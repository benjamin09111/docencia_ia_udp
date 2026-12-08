# Continuar (actualizado el 9 de diciembre de 2026)

Proyecto: `mvp-actividades-ia/`. Rama `staging`. Plan detallado: `mvp-actividades-ia/docs/plan-reutilizacion.md`.

## Lo que pedí

1. **Reutilizar** pruebas o actividades hechas: importarlas, volver a editarlas y decirle al agente «básate en esta
   prueba y crea una nueva para este año», indicando si algo cambia o no. Como acción nueva en la lista de actividades.
2. **Entrenar «mi agente»**: subir mis pruebas para que el Agente de Actividades aprenda cómo las hago.
3. **Logo** en la prueba o actividad (por defecto el de la UDP, indicándolo).

Pedido: dividir por fases, con pruebas, asegurando que cada una funcione. Partir por la fase 1.

## Fases

| Fase | Qué | Estado |
|---|---|---|
| 1 | Reutilizar actividades guardadas en la app (copiar, o versión nueva con IA e informe) | Lista. Commit `b159a39`, sin subir |
| 2 | Importar pruebas antiguas en PDF o Word como actividades editables | Lista, con commit, sin subir |
| 3 | «Mi agente»: guía de estilo editable sacada de mis pruebas (no se entrena un modelo) | Sin empezar |
| 4 | Logo propio en PDF y Word (UDP por defecto) | Sin empezar |

## Fase 2: qué hay

- Botón **Importar PDF o Word** en «Actividades creadas» de cada curso.
- La IA solo transcribe; los avisos dicen qué faltaba en el archivo o qué no coincide. La rúbrica es propuesta de la IA.
- Código: `agents/activities/importer.py`, `document_text.py`, `import_agent.py`, `ImportForm.tsx`.
- Probado con IA real en PDF y Word con pruebas inventadas. **Falta probarlo con una prueba mía de verdad.**

## Queda

1. Probar los clics de «Reutilizar» e «Importar» en el navegador (yo).
2. Subir las fases 1 y 2 a `staging` cuando yo lo pida.

Siguiente: **fase 3** («mi agente»: guía de estilo a partir de mis pruebas).

## Cómo retomar

```bash
cd mvp-actividades-ia
npm run dev -- -p 3100     # cerrar antes cualquier servidor viejo en el 3100
npm test                   # necesita DATABASE_URL en el entorno; no correr dos suites a la vez
```

Saldo en OpenRouter: US$ 4,07. Cada versión nueva con IA tarda entre 2 y 3 minutos.

Aparte, siguen pendientes los puntos de `mvp-actividades-ia/docs/recomendaciones.md`.
