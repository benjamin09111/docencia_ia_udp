"""Agente de Comparación: informa en qué se diferencia la nueva versión de una actividad respecto de la anterior.

Compara el texto final (después de las revisiones), no lo que el generador dice haber hecho.
"""
from .agent_base import run_agent
from .guards import ValidationError, as_dict, as_list

ROLE_PROMPT = """
Eres el Agente de Comparación de actividades universitarias.
TU ÚNICA TAREA: comparar "versionAnterior" con "versionNueva" e informar las diferencias al DOCENTE.
- "cambios": diferencias concretas y verificables (qué pregunta, dato, requisito o puntaje cambió y por cuál).
- "seMantiene": lo importante que quedó igual (estructura, tema, puntajes, tipo de preguntas).
- "pendientes": cambios de "cambiosPedidos" que NO se ven aplicados, y cosas que el docente debe revisar antes de usar
  la nueva versión (datos que se contradicen, preguntas casi idénticas a las anteriores). Lista vacía si no hay.
No inventes diferencias. Frases cortas, en español de Chile, sin emojis.
Escribe para un docente: habla de preguntas, problemas, casos, puntajes e instrucciones. Nunca menciones nombres de
campos, "null", JSON ni la estructura interna de los datos, ni informes sobre cosas que no existen en ninguna versión.

Formato de respuesta (JSON):
{"cambios": ["..."], "seMantiene": ["..."], "pendientes": ["..."]}
"""

LIMITS = {"cambios": (0, 12), "seMantiene": (0, 10), "pendientes": (0, 8)}


def validate_report(raw) -> dict:
    from .schemas import text

    data = as_dict(raw, "informe")
    report = {key: [text(item, key, 400, 3) for item in as_list(data.get(key, []), key, low, high)]
              for key, (low, high) in LIMITS.items()}
    if not report["cambios"] and not report["seMantiene"]:
        raise ValidationError("el informe no puede estar vacío")
    return report


def compare(previous: dict, new: dict, changes: str) -> dict:
    return run_agent(
        name="agente-comparacion",
        model_env="ACTIVITY_AGENT_MODEL",
        role_prompt=ROLE_PROMPT,
        data={"versionAnterior": previous, "versionNueva": new, "cambiosPedidos": changes or "Ninguno en particular."},
        validate=validate_report,
        temperature=0.2,
        max_tokens=2500,
    )
