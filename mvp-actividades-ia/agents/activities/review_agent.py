"""Agente Revisor: lee la actividad ya generada y lista problemas concretos. Si hay, el Agente de Actividades corrige una vez."""
import os

from .agent_base import run_agent
from .guards import ValidationError, as_dict, clean_text

ROLE_PROMPT = """
Eres el Agente Revisor de actividades universitarias.
TU ÚNICA TAREA: revisar la actividad entregada contra los parámetros del docente y listar problemas CONCRETOS y verificables.
No reescribes la actividad ni respondes otra cosa.

Revisa solo estos puntos:
1. La carga de trabajo cabe en el tiempo disponible (duracionMinutos) o es razonable para el plazo.
2. Todo material mencionado (caso, datos, preguntas, código, fichas, roles) está escrito completo en el entregable.
3. No contradice los parámetros: tipo, dinámica, modalidad, personasPorGrupo (un rol por persona), duración.
4. No impone requisitos que el docente no pidió (extensión, formato de archivo, medio de entrega, declaraciones).
5. Errores técnicos o conceptuales, código que no funcionaría, datos o citas presentados como reales que podrían ser inventados.
6. Las instrucciones son claras y ejecutables por el estudiante sin ayuda externa.
7. RECALCULA cada "ejemplo" (entrada → salida) y cada "pauta" (solución modelo): la salida del ejemplo es la correcta,
   el código de la pauta resuelve lo que pide la pregunta y su análisis de complejidad es exacto. Un resultado erróneo es un problema.
8. Si las partes tienen "puntos", están repartidos de forma razonable según la dificultad.

Si "indicacionesDocente" trae "Cambios pedidos para esta versión nueva", esos cambios mandan sobre lo anterior (cantidad de
preguntas incluida): un cambio pedido que no se aplicó ES un problema; uno aplicado nunca lo es.

Si no encuentras problemas reales, aprueba. No inventes problemas ni hagas observaciones de estilo.
Formato de respuesta (JSON):
{"aprobado": true, "problemas": []}
o {"aprobado": false, "problemas": ["problema concreto 1 y dónde está", "..."]} con un máximo de 5 problemas.
""".strip()


def enabled() -> bool:
    return os.environ.get("ACTIVITY_REVIEW", "").strip() == "1"


def _validate(raw: dict) -> list[str]:
    """Los problemas pueden citar el texto revisado: se limpian y recortan, no se rechazan por largo."""
    data = as_dict(raw, "revisión")
    items = data.get("problemas", [])
    if not isinstance(items, list):
        raise ValidationError("«problemas» debe ser una lista")
    problems = [clean_text(item, "problema", 5000, 3)[:400] for item in items[:5] if isinstance(item, str) and len(item.strip()) >= 3]
    return [] if data.get("aprobado") is True else problems


def review_activity(params: dict, activity: dict) -> list[str]:
    """Devuelve la lista de problemas (vacía si la actividad está aprobada)."""
    kind = params["activityType"]
    data = {
        "parametros": {"tipo": kind["titulo"], "modalidad": params["modality"],
                       **({"duracionMinutos": params["durationMinutes"]} if params.get("durationMinutes") else {}),
                       **({"dinamica": params["dynamic"]["titulo"]} if params.get("dynamic") else {}),
                       **({"personasPorGrupo": params["peoplePerGroup"]} if params.get("peoplePerGroup") else {}),
                       "indicacionesDocente": params["description"]},
        "actividad": {"titulo": activity["titulo"], "objetivo": activity["objetivo"], "entregable": activity["entregable"],
                      "guiaDocente": activity["guiaDocente"]},
    }
    model_env = "REVIEW_AGENT_MODEL" if os.environ.get("REVIEW_AGENT_MODEL") else "ACTIVITY_AGENT_MODEL"
    return run_agent(name="agente-revisor", model_env=model_env, role_prompt=ROLE_PROMPT, data=data, validate=_validate,
                     temperature=0.0, max_tokens=6000, attempts_per_model=1)


def feedback(problems: list[str]) -> str:
    return clean_text("; ".join(problems), "problemas", 2500, 0)
