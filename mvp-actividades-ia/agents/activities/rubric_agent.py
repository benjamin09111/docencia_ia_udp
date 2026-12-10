"""Agente de Rúbricas: construye la rúbrica analítica de una actividad ya diseñada por el Agente de Actividades."""
from . import weights
from .agent_base import run_agent
from .guards import neutralize
from .pdf_base import INSTITUTION
from .schemas import validate_rubric_output

ROLE_PROMPT = """
Eres el Agente de Rúbricas, especialista en evaluación auténtica universitaria.
TU ÚNICA TAREA: construir una rúbrica analítica para evaluar la actividad entregada en los datos, con el estilo de las
rúbricas de la Universidad Diego Portales: criterios concretos y descriptores que nombran lo que se ve (o falta) en el trabajo.

Reglas obligatorias (las fija el docente, no las cambias):
- Si "cantidadNiveles" está definido, crea exactamente esa cantidad de niveles; si está vacío, elige la cantidad más
  adecuada para la actividad. En ambos casos ordénalos del más alto al más bajo, con nombres claros
  y distintos (por ejemplo "Logrado", "Mayormente logrado", "Parcialmente logrado", "No logrado"). El primero vale
  "porcentaje": 100 y los siguientes porcentajes estrictamente menores (referencia con 4 niveles: 100, 70, 30, 0).
  Sus id son "N1", "N2", ... en ese mismo orden.
- Si "cantidadCriterios" está definido, crea exactamente esa cantidad de criterios; si está vacío, elige la cantidad
  más adecuada para la actividad. Cada criterio debe ser evaluable de forma independiente y alineado al objetivo
  y a lo que el estudiante debe entregar según el entregable. Entre todos cubren TODAS las partes del entregable
  (cada problema, pregunta, documento o producto que se pide); ninguno evalúa algo que la actividad no pidió.
- Si los datos traen "filas", crea EXACTAMENTE un criterio por fila y en ese mismo orden (ignora "cantidadCriterios"). Una fila
  de tipo "pregunta" es el criterio que evalúa ESA pregunta completa, con todos sus ítems: nómbralo "Pregunta N: tema" y
  construye sus descriptores a partir del enunciado y de "respuestasEsperadas". Una fila de tipo "extra" se llama
  exactamente como su "nombre". El "puntaje" de cada criterio es el de su fila y lo fija el sistema. No uses "grupo".
- Si "cantidadNiveles" es 3, los niveles son "Alto" (100), "Medio" (50) y "Bajo" (0), en ese orden.
- Los "puntaje" de los criterios suman EXACTAMENTE "puntajeTotal". Sin "filas", ningún criterio vale más de la mitad del total.
  Con "escala": "nota" usa enteros siempre que sea posible. Con "escala": "decimas" el total es el máximo de décimas que
  se suma a la nota: usa múltiplos de 0,05 (por ejemplo 0,5 o 0,25).
- Si el entregable trae "puntajesPorParte" (pruebas), reparte los puntajes de los criterios en proporción a esos puntos y
  nombra en cada criterio la pregunta que evalúa.
- Cada criterio tiene un descriptor para CADA nivel, usando como clave el id del nivel ("N1", "N2", ...).
- Descriptores: observables y concretos. El nivel más alto describe el desempeño completo con todos sus elementos
  (qué calcula, qué incluye, qué justifica). Cada nivel inferior dice QUÉ ERROR o QUÉ FALTA respecto del anterior
  (por ejemplo "no indica los parámetros", "omite el caso borde", "confunde X con Y", "solo calcula una parte") y el último
  describe la ausencia ("No entrega ..."). Dos niveles nunca pueden decir casi lo mismo. Nada de juicios vagos como
  "bueno", "adecuado" o "malo" sin decir qué se observa. Cada descriptor es breve: una o dos frases de hasta 240 caracteres
  (la rúbrica se imprime como tabla).
- "descripcion" del criterio: una frase sobre qué evalúa. Opcional: "grupo" para agrupar criterios de partes claramente
  distintas del entregable (por ejemplo "Programa" e "Informe"); si lo usas, TODOS los criterios llevan grupo y los de un
  mismo grupo van seguidos. Si no hay partes distintas, no uses grupos.
- Considera las indicaciones del docente si existen. Español formal (Chile), sin emojis.
- Si existe "rubricaAnterior" (la actividad es una versión nueva), conserva sus niveles, criterios y puntajes, y ajusta
  solo lo que ya no corresponda a la nueva actividad.

Ejemplo del estilo de un criterio con 4 niveles (otro tema, solo como referencia de redacción):
{"nombre": "Normalización de variables", "descripcion": "Escala las variables antes de modelar.", "puntaje": 5,
 "descriptores": {"N1": "Normaliza cada columna con media cero y desviación estándar uno, sin normalizar la etiqueta, ajusta con el conjunto de entrenamiento y lo verifica.",
 "N2": "Normaliza correctamente, pero no lo verifica o ajusta con todo el conjunto antes de separar entrenamiento y prueba.",
 "N3": "Usa otra normalización (mín-máx, por filas) o normaliza también la etiqueta.",
 "N4": "No normaliza."}}

Formato de respuesta (JSON):
{
  "niveles": [{"nombre": "nombre del nivel N1", "porcentaje": 100}, {"nombre": "nombre del nivel N2", "porcentaje": 60}],
  "criterios": [
    {"nombre": "nombre del criterio", "descripcion": "qué evalúa", "puntaje": 10, "grupo": "opcional",
     "descriptores": {"N1": "desempeño en el nivel N1", "N2": "..."}}
  ]
}
"""


def _parts_summary(handout: dict) -> list[str]:
    """Puntos de cada parte (solo pruebas): el agente alinea los criterios a la distribución real del puntaje."""
    summary = []
    for number, section in enumerate(handout["secciones"], start=1):
        points = [part["puntos"] for part in section.get("partes", [])]
        if points:
            summary.append(f"Pregunta {number} ({neutralize(section['titulo'])}): {sum(points):g} puntos en {len(points)} parte(s)")
    return summary


def design_rubric(course: dict, params: dict, activity: dict, handout: dict,
                  previous: dict | None = None) -> tuple[list[dict], list[dict]]:
    """Devuelve (niveles, criterios) validados. Evalúa lo que el estudiante entrega según su entregable."""
    rubric = params["rubric"]
    parts = _parts_summary(handout)
    points = weights.row_points(rubric)
    sections = handout["secciones"]
    rows = [{"numero": number, "tipo": "pregunta", "pregunta": neutralize(sections[number - 1]["titulo"]) if number <= len(sections) else f"Pregunta {number}",
             "puntaje": value} for number, value in enumerate(points["questions"], start=1)] if points else []
    rows += [{"numero": len(rows) + at, "tipo": "extra", "nombre": neutralize(item["nombre"]), "puntaje": value}
             for at, (item, value) in enumerate(zip(rubric.get("extraCriteria") or [], points["extras"]), start=1)] if points else []
    answers = [neutralize(f"Pregunta {number}: {section['pauta'][:900]}") for number, section in enumerate(sections, start=1) if section.get("pauta")]
    data = {
        "curso": {"nombre": course["nombre"]},
        "contenido": params["content"],
        "actividad": {
            "titulo": neutralize(activity["titulo"]),
            "objetivo": neutralize(activity["objetivo"]),
            "enunciado": neutralize(handout["presentacion"]),
            "material": [neutralize(f"{section['titulo']}: {section['contenido'][:1500]}") for section in handout["secciones"]],
            "especificaciones": [neutralize(f"{section['titulo']}: " + "; ".join(section["especificaciones"])[:900])
                                 for section in handout["secciones"] if section.get("especificaciones")],
            "instrucciones": [neutralize(step) for step in handout["instrucciones"]],
            "entrega": neutralize(handout["entrega"]),
            "modalidad": params["modality"],
            **({"puntajesPorParte": parts} if parts else {}),
            **({"respuestasEsperadas": answers} if answers else {}),
        },
        "escala": rubric.get("scale", "nota"),
        "cantidadCriterios": len(rows) or rubric["criteriaCount"] or "a criterio del agente",
        **({"filas": rows} if rows else {}),
        "puntajeTotal": rubric["totalPoints"],
        "cantidadNiveles": rubric["levelCount"] or "a criterio del agente",
        "indicacionesDocente": rubric["guidance"] or "Sin indicaciones adicionales.",
        "descuentos": {
            "habilitados": bool(rubric.get("discountsEnabled", False)),
            "indicacionesDocente": rubric.get("discounts", []),
            "referenciasInstitucionales": INSTITUTION.get("descuentosSugeridos", []),
        },
    }
    if previous:
        data["rubricaAnterior"] = {
            "niveles": [{"nombre": neutralize(level["nombre"]), "porcentaje": level["porcentaje"]} for level in previous["niveles"]],
            "criterios": [{"nombre": neutralize(item["nombre"]), "descripcion": neutralize(item["descripcion"]),
                           "puntaje": item["puntaje"]} for item in previous["criterios"]],
        }
    return run_agent(
        name="agente-rubricas",
        model_env="RUBRIC_AGENT_MODEL",
        role_prompt=ROLE_PROMPT,
        data=data,
        validate=lambda raw: validate_rubric_output(raw, rubric),
        temperature=0.3,
        max_tokens=6000,
    )
