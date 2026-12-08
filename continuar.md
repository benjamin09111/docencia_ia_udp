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
| 1 | Reutilizar actividades guardadas en la app (copiar, o versión nueva con IA e informe) | Construida y probada, **sin commit** |
| 2 | Importar pruebas antiguas en PDF o Word como actividades editables | Sin empezar |
| 3 | «Mi agente»: guía de estilo editable sacada de mis pruebas (no se entrena un modelo) | Sin empezar |
| 4 | Logo propio en PDF y Word (UDP por defecto) | Sin empezar |

## Fase 1: qué hay

- Acción **Reutilizar** en la lista y dentro de cada actividad.
- **Copiar tal cual** (sin IA), en el mismo curso u otro, con rúbrica e imágenes.
- **Versión nueva con IA**: «¿Qué debe cambiar?», casillas «Mantener exactamente igual» por pregunta e informe de qué
  cambió, qué se mantiene y qué revisar. La original no se modifica.
- Código: `agents/activities/reuse.py`, `points.py`, `renewal_report_agent.py`, `ReuseForm.tsx`, `RenewalReport.tsx`.

**Sin commit.** Todo está solo en este computador.

## Fase 1: probado (9 de diciembre)

- `npm test`: 125 pruebas (2 omitidas, las de IA real). `test:ui` 4/4, `test:http` 12/12, tipos y compilación sin errores.
- Pantalla «Reutilizar», copia, informe en pantalla y PDF a través de la app (sin IA).
- Con IA real: cambios aplicados, pregunta fija idéntica, total de puntos respetado, imágenes y exportaciones.
- El rechazo «fuera de alcance» no se reprodujo; ahora se reintenta una vez y el registro nombra al agente.

## Fase 1: queda

1. Probar los clics de la pantalla «Reutilizar» en el navegador (yo).
2. Subir a `staging` cuando yo lo pida.
3. Defectos menores del modelo vistos con IA real: el informe a veces agrega avisos de más, y las instrucciones pueden
   salir en «usted» aunque la modalidad sea individual. A veces no aplica un cambio tal cual; el informe lo avisa.

Siguiente: **fase 2** (importar pruebas en PDF o Word).

## Cómo retomar

```bash
cd mvp-actividades-ia
npm run dev -- -p 3100     # cerrar antes cualquier servidor viejo en el 3100
npm test                   # necesita DATABASE_URL en el entorno; no correr dos suites a la vez
```

Saldo en OpenRouter: US$ 4,07. Cada versión nueva con IA tarda entre 2 y 3 minutos.

Aparte, siguen pendientes los puntos de `mvp-actividades-ia/docs/recomendaciones.md`.
