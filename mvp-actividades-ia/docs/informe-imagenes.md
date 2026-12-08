# Informe: modelo para generar ilustraciones

Diciembre 2026 · Pruebas reales en OpenRouter · Gasto de la comparación: US$ 0,46

## Decisión

`black-forest-labs/flux-3-1-image` con `quality: low` (**US$ 0,0075 por imagen**), sin modelo de respaldo.
En las 5 pruebas no tuvo errores y escribió bien el texto en español. `low` y `high` dieron resultados
equivalentes en esas pruebas y `low` cuesta la mitad.

## Qué se probó

Pedidos típicos de una guía universitaria: una escena, una pila (estructura de datos), una red, un ciclo y un
esquema de memoria. La revisión fue visual: texto inventado, ortografía, elementos duplicados y flechas.
Primera ronda con 3 pedidos y 6 modelos; segunda ronda con los 5 pedidos para los finalistas.

| Modelo | US$/imagen | Resultado |
|---|---|---|
| `black-forest-labs/flux-3-1-image` (`low`) | 0,0075 | Las 5 correctas. **Elegido** |
| `black-forest-labs/flux-3-1-image` (calidad por defecto) | 0,015 | Correctas, el doble de caro |
| `recraft/recraft-v4.1-flash` | 0,007 | Inventó texto y duplicó un computador |
| `meta/muse-image` | 0,01 | Inventó títulos y texto; una flecha mal |
| `bytedance-seed/seedream-5-0-flash` | 0,018 | Rótulo «Switch» mal puesto |
| `bytedance-seed/seedream-5-5` | 0,02 | Bien en la 1.ª ronda; en la 2.ª escribió «nombe» y desordenó el ciclo |
| `google/gemini-3.1-flash-lite-image` | 0,034 | Inventó un bloque «D»; una flecha mal |

Es una muestra chica (pocas imágenes por modelo): sirve para descartar, no para garantizar. El docente debe
revisar cada imagen antes de guardar.

## Cuándo no usar una ilustración

Para diagramas con texto y relaciones exactas (flujo, arquitectura, secuencia, clases) se usa el **Agente de
Diagramas**: un modelo de texto describe cajas y flechas y el dibujo lo hace el código. Sale más barato, el texto
nunca se deforma y no hay elementos inventados. La ilustración queda para escenas y figuras que no son diagramas.

## Preguntas a partir de una imagen propia

Usa el modelo de texto (`anthropic/claude-haiku-5.5`) con la imagen adjunta; la imagen no se redibuja: en el
documento va la que subió el docente. En las pruebas reales:

- leyó correctamente los valores de un gráfico de barras e hizo bien los cálculos;
- en un diagrama de clases se centró en el foco pedido (acoplamiento);
- ignoró una instrucción maliciosa escrita dentro de la imagen y la advirtió;
- declaró ilegible una imagen borrosa en vez de inventar su contenido.

## Cambiar de modelo

En `.env.local`: `IMAGE_AGENT_MODEL`, `IMAGE_QUALITY`, `IMAGE_FALLBACK_MODEL`, `IMAGE_TIMEOUT_SECONDS` e
`IMAGE_DAILY_LIMIT` (ilustraciones por docente y día; por defecto 10). Lista de modelos y precios:
`GET https://openrouter.ai/api/v1/images/models`.
