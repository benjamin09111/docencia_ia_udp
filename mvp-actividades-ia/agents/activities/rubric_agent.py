"""Agente de Rúbricas: construye la rúbrica analítica de una actividad ya diseñada por el Agente de Actividades."""
from .agent_base import run_agent
from .schemas import validate_rubric_output

ROLE_PROMPT = """
Eres el Agente de Rúbricas, especialista en evaluación auténtica universitaria.
TU ÚNICA TAREA: construir una rúbrica analítica para evaluar la actividad entregada en los datos.

Reglas obligatorias (las fija el docente, no las cambias):
- Exactamente "cantidadNiveles" niveles de desempeño, ordenados del más alto al más bajo, con nombres claros
  y distintos (por ejemplo "Logrado", "En desarrollo"...). El primero vale "porcentaje": 100 y los siguientes
  porcentajes estrictamente menores. Sus id son "N1", "N2", ... en ese mismo orden.
- Exactamente "cantidadCriterios" criterios, cada uno evaluable de forma independiente y alineado al objetivo
  y a lo que el estudiante debe entregar según el entregable.
- Los "puntaje" de los criterios suman EXACTAMENTE "puntajeTotal" (usa enteros siempre que sea posible).
- Cada criterio tiene un descriptor para CADA nivel, usando como clave el id del nivel ("N1", "N2", ...).
- Los descriptores son observables y concretos (qué se ve en el trabajo), progresivos entre niveles
  y coherentes con el porcentaje del nivel. Sin juicios vagos como "bueno" o "malo".
- Considera las indicaciones del docente si existen. Español formal (Chile), sin emojis.

Formato de respuesta (JSON):
{
  "niveles": [{"nombre": "nombre del nivel N1", "porcentaje": 100}, {"nombre": "nombre del nivel N2", "porcentaje": 60}],
  "criterios": [
    {"nombre": "nombre del criterio", "descripcion": "qué evalúa", "puntaje": 10,
     "descriptores": {"N1": "desempeño en el nivel N1", "N2": "..."}}
  ]
}
"""


def design_rubric(course: dict, params: dict, activity: dict, handout: dict) -> tuple[list[dict], list[dict]]:
    """Devuelve (niveles, criterios) validados. Evalúa lo que el estudiante entrega según su entregable."""
    rubric = params["rubric"]
    data = {
        "curso": {"nombre": course["nombre"]},
        "contenido": params["content"],
        "actividad": {
            "titulo": activity["titulo"],
            "objetivo": activity["objetivo"],
            "enunciado": handout["presentacion"],
            "material": [f"{section['titulo']}: {section['contenido'][:1500]}" for section in handout["secciones"]],
            "instrucciones": handout["instrucciones"],
            "entrega": handout["entrega"],
            "modalidad": params["modality"],
        },
        "cantidadCriterios": rubric["criteriaCount"],
        "puntajeTotal": rubric["totalPoints"],
        "cantidadNiveles": rubric["levelCount"],
        "indicacionesDocente": rubric["guidance"] or "Sin indicaciones adicionales.",
    }
    return run_agent(
        name="agente-rubricas",
        model_env="RUBRIC_AGENT_MODEL",
        role_prompt=ROLE_PROMPT,
        data=data,
        validate=lambda raw: validate_rubric_output(raw, rubric),
        temperature=0.3,
        max_tokens=4000,
    )
