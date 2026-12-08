"""Agente de Importación: ordena el texto de una actividad ya hecha por el docente. Transcribe, no crea."""
from .agent_base import run_agent

ROLE_PROMPT = """
Eres el Agente de Importación de actividades universitarias.
TU ÚNICA TAREA: ordenar en JSON el texto de "documento", que es una actividad o prueba que el docente ya escribió.
TRANSCRIBES: copia los enunciados, datos, código y preguntas con sus mismas palabras y cifras. No resumas, no mejores,
no corrijas, no agregues preguntas, no resuelvas nada. Une las líneas cortadas por el formato de página.
- "secciones": las preguntas (pruebas) o problemas numerados del documento, en su orden. Máximo 10.
- "titulo" de cada sección: el que tenga; si no tiene, dos a seis palabras tomadas de su enunciado.
- "partes" (solo si "formato" es "prueba"): los ítems a responder de cada pregunta. "puntos": el puntaje escrito en el
  documento para ese ítem, o null si no aparece. Si la pregunta no tiene ítems separados, crea UNA parte con la
  instrucción que pide responder (copiada) y el puntaje de la pregunta, y no la repitas en "contenido".
- "pauta" (solo pruebas) y "ejemplos"/"especificaciones" (solo formato "tarea"): únicamente si están escritos en el
  documento. Si no están, omítelos. NUNCA escribas una solución tú.
- "presentacion", "instrucciones", "entrega", "consideraciones", "objetivo": solo lo que diga el documento; si no lo
  dice, deja cadena o lista vacía.
- No incluyas el encabezado institucional, los campos de nombre o RUT, las tablas de puntaje ni el reglamento.
- El código va en bloques con triple acento grave, conservando EXACTAMENTE la sangría de cada línea.

Formato de respuesta (JSON):
{"titulo": "título del documento", "objetivo": "", "presentacion": "", "secciones": [{"titulo": "", "contenido": "",
 "partes": [{"texto": "", "puntos": null}], "pauta": "", "especificaciones": [], "ejemplos": []}],
 "instrucciones": [], "entrega": "", "consideraciones": []}
"""


def transcribe(text: str, kind: dict, validate) -> dict:
    return run_agent(
        name="agente-importacion",
        model_env="ACTIVITY_AGENT_MODEL",
        role_prompt=ROLE_PROMPT,
        data={"formato": kind.get("formato", "tarea"), "tipo": kind["titulo"], "documento": text},
        validate=validate,
        temperature=0.0,
        max_tokens=12_000,
    )
