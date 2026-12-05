"""Esquemas estrictos de salida de los agentes y del documento de actividad editable."""
from .guards import (ValidationError, as_dict, as_int, as_list, as_number, clean_text, contains_secret,
                     reject_unknown_keys)

DOCUMENT_KEYS = {"actividad", "guiaDocente", "entregable", "rubrica"}
GUIDE_KEYS = {"preparacion", "pasos", "cierre"}
HANDOUT_KEYS = {"presentacion", "secciones", "instrucciones", "entrega", "consideraciones"}


def _invalid(field):
    raise ValidationError(f"El campo «{field}» tiene un valor no permitido.")


def text(value, field, max_length, min_length=1):
    result = clean_text(value, field, max_length, min_length)
    if contains_secret(result):
        raise ValidationError(f"El campo «{field}» contiene datos no permitidos.")
    return result


def validate_steps(raw_steps, max_minutes: int) -> list[dict]:
    steps = []
    for index, raw in enumerate(as_list(raw_steps, "pasos de la guía docente", 1, 12), start=1):
        step = as_dict(raw, f"paso {index}")
        steps.append({
            "paso": index,
            "titulo": text(step.get("titulo"), f"título del paso {index}", 120, 2),
            "descripcion": text(step.get("descripcion"), f"descripción del paso {index}", 1200, 5),
            "minutos": as_int(step.get("minutos"), f"minutos del paso {index}", 1, max_minutes),
        })
    return steps


def validate_teacher_guide(raw, duration_minutes: int) -> dict:
    """Guía para el docente (solo en tipos con guía): cómo aplicar la actividad en clase, paso a paso con tiempos."""
    guide = as_dict(raw, "guiaDocente")
    reject_unknown_keys(guide, GUIDE_KEYS, "guiaDocente")
    steps = validate_steps(guide.get("pasos"), duration_minutes)
    total = sum(step["minutos"] for step in steps)
    if total != duration_minutes:
        raise ValidationError(f"los minutos de los pasos de la guía docente suman {total} y deben sumar exactamente {duration_minutes}")
    return {
        "preparacion": [text(item, "preparación", 300, 2) for item in as_list(guide.get("preparacion", []), "preparacion", 0, 10)],
        "pasos": steps,
        "cierre": text(guide.get("cierre"), "cierre", 1000, 5),
    }


def validate_considerations(raw, required: bool) -> list[str]:
    """Consideraciones (uso de IA, plagio, formato...): obligatorias solo en tipos que las piden (Tarea)."""
    if not required:
        if raw not in (None, []):
            raise ValidationError("este tipo de actividad no lleva consideraciones: devuelve \"consideraciones\": []")
        return []
    return [text(item, "consideraciones", 300, 3) for item in as_list(raw, "consideraciones", 1, 8)]


def validate_handout(raw, with_considerations: bool) -> dict:
    """Entregable para el estudiante: el documento que lee y desarrolla (va al PDF)."""
    handout = as_dict(raw, "entregable")
    reject_unknown_keys(handout, HANDOUT_KEYS, "entregable")
    sections = []
    for index, item in enumerate(as_list(handout.get("secciones", []), "secciones", 0, 10), start=1):
        section = as_dict(item, f"sección {index}")
        sections.append({"titulo": text(section.get("titulo"), f"título de la sección {index}", 120, 2),
                         "contenido": text(section.get("contenido"), f"contenido de la sección {index}", 4000, 5)})
    return {
        "presentacion": text(handout.get("presentacion"), "presentacion", 1500, 10),
        "secciones": sections,
        "instrucciones": [text(item, "instrucciones", 800, 3) for item in as_list(handout.get("instrucciones"), "instrucciones", 1, 15)],
        "entrega": text(handout.get("entrega"), "entrega", 1000, 5),
        "consideraciones": validate_considerations(handout.get("consideraciones"), with_considerations),
    }


def validate_activity_output(raw: dict, duration_minutes, with_guide: bool, with_considerations: bool) -> dict:
    """Salida del Agente de Actividades: título, objetivo, guía docente (si corresponde) y entregable del estudiante."""
    data = as_dict(raw, "actividad")
    if with_guide:
        if not duration_minutes:
            raise ValidationError("La guía docente requiere una duración.")
        guide = validate_teacher_guide(data.get("guiaDocente"), duration_minutes)
    elif data.get("guiaDocente") is not None:
        raise ValidationError("este tipo de actividad no lleva guiaDocente: devuelve \"guiaDocente\": null")
    else:
        guide = None
    return {
        "titulo": text(data.get("titulo"), "titulo", 160, 3),
        "objetivo": text(data.get("objetivo"), "objetivo", 800, 10),
        "guiaDocente": guide,
        "entregable": validate_handout(data.get("entregable"), with_considerations),
    }


def validate_criteria(raw_criteria, levels: list[dict], expected_count=None) -> list[dict]:
    level_ids = [level["id"] for level in levels]
    criteria = as_list(raw_criteria, "criterios", 1, 12)
    if expected_count is not None and len(criteria) != expected_count:
        raise ValidationError(f"se pidieron exactamente {expected_count} criterios y llegaron {len(criteria)}")
    result = []
    for index, raw in enumerate(criteria, start=1):
        criterion = as_dict(raw, f"criterio {index}")
        descriptors = as_dict(criterion.get("descriptores"), f"descriptores del criterio {index}")
        if sorted(descriptors) != sorted(level_ids):
            raise ValidationError(f"el criterio {index} debe tener descriptores exactamente para los niveles {', '.join(level_ids)}")
        result.append({
            "id": f"c{index}",
            "nombre": text(criterion.get("nombre"), f"nombre del criterio {index}", 120, 2),
            "descripcion": text(criterion.get("descripcion", ""), f"descripción del criterio {index}", 400, 0),
            "puntaje": as_number(criterion.get("puntaje"), f"puntaje del criterio {index}", 0.01, 1000),
            "descriptores": {level_id: text(descriptors[level_id], f"descriptor {level_id} del criterio {index}", 600, 3)
                             for level_id in level_ids},
        })
    return result


def validate_rubric_output(raw: dict, rubric_params: dict) -> tuple[list[dict], list[dict]]:
    """Salida del Agente de Rúbricas: niveles creados por el agente y criterios que suman el total."""
    from .params import validate_levels

    data = as_dict(raw, "rúbrica")
    levels = validate_levels(data.get("niveles"), rubric_params["levelCount"])
    criteria = validate_criteria(data.get("criterios"), levels, rubric_params["criteriaCount"])
    total = round(sum(criterion["puntaje"] for criterion in criteria), 2)
    if abs(total - rubric_params["totalPoints"]) > 0.01:
        raise ValidationError(f"los puntajes de los criterios suman {total:g} y deben sumar exactamente {rubric_params['totalPoints']}")
    return levels, criteria


def build_rubric(levels: list[dict], criteria: list[dict], pass_percent: float) -> dict:
    """Rúbrica final. Total y puntaje de aprobación se calculan, nunca los decide el modelo."""
    total = round(sum(criterion["puntaje"] for criterion in criteria), 2)
    return {
        "puntajeTotal": total,
        "exigencia": pass_percent,
        "puntajeAprobacion": round(total * pass_percent / 100, 2),
        "niveles": levels,
        "criterios": criteria,
    }


def validate_document(raw) -> dict:
    """Documento completo editado por el docente (PUT). Se revalida todo y se recalculan los derivados."""
    from .params import LIMITS, MODALITIES, activity_type, validate_dynamic, validate_levels, validate_schedule

    document = as_dict(raw, "documento")
    reject_unknown_keys(document, DOCUMENT_KEYS, "documento")
    activity = as_dict(document.get("actividad"), "actividad")
    kind_data = as_dict(activity.get("tipo"), "tipo")
    kind = activity_type(kind_data.get("id"))
    dynamic_data = kind_data.get("dinamica")
    dynamic, people = validate_dynamic(kind, as_dict(dynamic_data, "dinámica").get("id") if dynamic_data is not None else None,
                                       activity.get("personasPorGrupo"))
    with_guide = bool(kind.get("guiaDocente"))
    if with_guide:
        steps = validate_steps(as_dict(document.get("guiaDocente"), "guiaDocente").get("pasos"), LIMITS["durationMax"])
        activity = {**activity, "duracionMinutos": sum(step["minutos"] for step in steps)}
    duration, due_date = validate_schedule(kind, activity.get("duracionMinutos"), activity.get("fechaEntrega"), allow_past=True)
    output = validate_activity_output({"titulo": activity.get("titulo"), "objetivo": activity.get("objetivo"),
                                       "guiaDocente": document.get("guiaDocente"), "entregable": document.get("entregable")},
                                      duration, with_guide, bool(kind.get("consideraciones")))
    validated = {
        "titulo": output["titulo"],
        "objetivo": output["objetivo"],
        "contenido": text(activity.get("contenido"), "contenido", 800, 1),
        "tipo": {"id": kind["id"], "nombre": kind["titulo"], **({"dinamica": {"id": dynamic["id"], "nombre": dynamic["titulo"]}} if dynamic else {})},
        "personasPorGrupo": people,
        "modalidad": activity.get("modalidad") if activity.get("modalidad") in MODALITIES else _invalid("modalidad"),
        "duracionMinutos": duration,
        "fechaEntrega": due_date,
    }
    result = {"actividad": validated, "guiaDocente": output["guiaDocente"], "entregable": output["entregable"], "rubrica": None}
    if not kind["requiereRubrica"]:
        if document.get("rubrica") is not None:
            raise ValidationError(f"La actividad «{kind['titulo']}» no lleva rúbrica.")
        return result
    rubric = as_dict(document.get("rubrica"), "rubrica")
    levels = validate_levels(rubric.get("niveles"))
    criteria = validate_criteria(rubric.get("criterios"), levels)
    pass_percent = as_number(rubric.get("exigencia"), "exigencia", 1, 100, 1)
    result["rubrica"] = build_rubric(levels, criteria, pass_percent)
    return result
