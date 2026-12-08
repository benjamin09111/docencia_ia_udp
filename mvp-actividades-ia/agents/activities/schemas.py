"""Esquemas estrictos de salida de los agentes y del documento de actividad editable."""
from .content_rules import check_code_syntax, check_invented_length, check_workload
from .guards import ValidationError, as_dict, as_int, as_list, as_uuid, clean_text, contains_secret, forbidden_output, reject_unknown_keys
from .handout_schema import HANDOUT_KEYS, validate_considerations, validate_handout  # noqa: F401 - reexportados
from .rubric_schema import build_rubric, parse_edited_rubric, validate_criteria, validate_rubric_output  # noqa: F401

DOCUMENT_KEYS = {"actividad", "guiaDocente", "entregable", "rubrica", "genderFeedback", "renovacion", "importacion", "conEstilo", "logo"}
GUIDE_KEYS = {"preparacion", "pasos", "cierre"}


def _invalid(field):
    raise ValidationError(f"El campo «{field}» tiene un valor no permitido.")


def text(value, field, max_length, min_length=1, keep_indent=False):
    result = clean_text(value, field, max_length, min_length, keep_indent=keep_indent)
    if contains_secret(result):
        raise ValidationError(f"El campo «{field}» contiene datos no permitidos.")
    if forbidden_output(result):
        raise ValidationError(f"El campo «{field}» no admite enlaces, correos ni código de navegador: descríbelos sin escribirlos.")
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


def validate_activity_output(raw: dict, duration_minutes, kind: dict, description=None, total_points=None,
                             allow_images: bool = False) -> dict:
    """Salida del Agente de Actividades: título, objetivo, guía docente (si corresponde) y entregable del estudiante.
    Con `description` (pedido del docente) también aplica las reglas de contenido; sin ella (edición manual) las omite."""
    data = as_dict(raw, "actividad")
    if kind.get("guiaDocente"):
        if not duration_minutes:
            raise ValidationError("La guía docente requiere una duración.")
        guide = validate_teacher_guide(data.get("guiaDocente"), duration_minutes)
    elif data.get("guiaDocente") is not None:
        raise ValidationError("este tipo de actividad no lleva guiaDocente: devuelve \"guiaDocente\": null")
    else:
        guide = None
    handout = validate_handout(data.get("entregable"), kind, total_points, allow_images)
    if description is not None:
        check_workload(handout, duration_minutes, kind)
        check_invented_length(handout, description)
        check_code_syntax(handout)
    return {
        "titulo": text(data.get("titulo"), "titulo", 160, 3),
        "objetivo": text(data.get("objetivo"), "objetivo", 800, 10),
        "guiaDocente": guide,
        "entregable": handout,
    }


def validate_renewal(raw) -> dict:
    """Origen e informe de cambios de una versión nueva (solo se ve en pantalla)."""
    from .renewal_report_agent import validate_report

    data = as_dict(raw, "renovacion")
    reject_unknown_keys(data, {"origen", "indicaciones", "informe"}, "renovacion")
    return {
        "origen": text(data.get("origen"), "origen", 160, 1),
        "indicaciones": clean_text(data.get("indicaciones", ""), "indicaciones", 1500),
        "informe": None if data.get("informe") is None else validate_report(data["informe"]),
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
    if kind.get("guiaDocente"):
        steps = validate_steps(as_dict(document.get("guiaDocente"), "guiaDocente").get("pasos"), LIMITS["durationMax"])
        activity = {**activity, "duracionMinutos": sum(step["minutos"] for step in steps)}
    duration, due_date = validate_schedule(kind, activity.get("duracionMinutos"), activity.get("fechaEntrega"), allow_past=True)
    rubric_raw = document.get("rubrica")
    total_points = rubric_raw.get("puntajeTotal") if isinstance(rubric_raw, dict) and kind.get("puntajePorPregunta") else None
    output = validate_activity_output({"titulo": activity.get("titulo"), "objetivo": activity.get("objetivo"),
                                       "guiaDocente": document.get("guiaDocente"), "entregable": document.get("entregable")},
                                      duration, kind, total_points=total_points, allow_images=True)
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
    if isinstance(document.get("genderFeedback"), dict):
        result["genderFeedback"] = document["genderFeedback"]
    if document.get("logo") is not None:  # sin «logo» los documentos llevan el de la institución
        logo = as_dict(document["logo"], "logo")
        reject_unknown_keys(logo, {"id"}, "logo")
        result["logo"] = {"id": as_uuid(logo.get("id"), "logo")}
    if document.get("conEstilo") is True:
        result["conEstilo"] = True
    if document.get("renovacion") is not None:
        result["renovacion"] = validate_renewal(document["renovacion"])
    if document.get("importacion") is not None:
        data = as_dict(document["importacion"], "importacion")
        reject_unknown_keys(data, {"archivo", "avisos"}, "importacion")
        result["importacion"] = {"archivo": text(data.get("archivo"), "archivo", 120, 1),
                                 "avisos": [text(item, "aviso", 300, 3) for item in as_list(data.get("avisos"), "avisos", 0, 20)]}
    if not kind["requiereRubrica"]:
        if rubric_raw is not None:
            raise ValidationError(f"La actividad «{kind['titulo']}» no lleva rúbrica.")
        return result
    result["rubrica"] = parse_edited_rubric(as_dict(rubric_raw, "rubrica"), validate_levels)
    return result
