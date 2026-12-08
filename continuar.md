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
| 1 | Reutilizar actividades guardadas en la app (copiar, o versión nueva con IA e informe) | Lista. Commit `b159a39`, en `staging` |
| 2 | Importar pruebas antiguas en PDF o Word como actividades editables | Lista. Commit `4e701ef`, en `staging` |
| 3 | «Mi agente»: guía de estilo editable sacada de mis pruebas (no se entrena un modelo) | Lista. Commit `9ea5e62`, en `staging` |
| 4 | Logo propio en PDF y Word (UDP por defecto) | Lista, en Configuración. Con commit, en `staging` |

## Qué quedó

- **Importar PDF o Word**, en «Actividades creadas» de cada curso. La IA solo transcribe.
- **Mi agente**, en la barra superior. Código: `agents/activities/teacher_style.py`, `style_agent.py`,
  `src/app/my-agent/`.
- **Logo**, en **Configuración**: de la plataforma (UDP por defecto) o propios; vale para todos los documentos.
- Importar y Mi agente probadas con IA real usando pruebas inventadas. **Falta probarlas con pruebas mías de verdad.**

## Queda

1. Probar en el navegador «Reutilizar», «Importar», «Mi agente» y el logo (yo).
2. Las 4 fases ya están en `staging`.

## Cómo retomar

```bash
cd mvp-actividades-ia
npm run dev -- -p 3100     # cerrar antes cualquier servidor viejo en el 3100
npm test                   # necesita DATABASE_URL en el entorno; no correr dos suites a la vez
```

Cada versión nueva con IA tarda entre 2 y 3 minutos.

Aparte, siguen pendientes los puntos de `mvp-actividades-ia/docs/recomendaciones.md`.
