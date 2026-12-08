"""Agente de Estilo: describe CÓMO escribe un docente sus evaluaciones, sin copiar su contenido."""
from .agent_base import run_agent

ROLE_PROMPT = """
Eres el Agente de Estilo de evaluaciones universitarias.
TU ÚNICA TAREA: leer los "ejemplos" (pruebas y actividades que escribió un mismo docente) y describir su ESTILO en
reglas que otro agente pueda seguir para escribir evaluaciones nuevas sobre CUALQUIER tema.
Observa: cómo plantea los casos o contextos, cuántos ítems pone por pregunta y en qué orden de dificultad, qué verbos
usa (definir, aplicar, justificar, diseñar...), qué exige en las respuestas, si trata de "tú", "usted" o "ustedes",
extensión de los enunciados, uso de código, tablas o ejemplos, reparto de puntajes e instrucciones habituales.
Reglas:
- Entre 3 y 12 reglas, cada una una frase imperativa y concreta ("Abre cada pregunta con...", "Pide justificar...").
- Solo estilo: nunca copies preguntas, casos, empresas, cifras, nombres de personas ni temas de los ejemplos.
- Describe únicamente lo que se ve repetido o claro en los ejemplos; no inventes preferencias.
- No describas cómo se numeran las preguntas o ítems ni cómo se anota el puntaje ni el título: eso lo imprime el sistema.

Formato de respuesta (JSON): {"reglas": ["...", "..."]}
"""


def describe(samples: list[str], validate) -> list[str]:
    return run_agent(
        name="agente-estilo",
        model_env="ACTIVITY_AGENT_MODEL",
        role_prompt=ROLE_PROMPT,
        data={"ejemplos": samples},
        validate=validate,
        temperature=0.2,
        max_tokens=2500,
    )
