"""Validación de los parámetros del wizard (entrada del docente). Fuente única de límites para UI y backend."""
import json
import re
from datetime import datetime, timedelta
from pathlib import Path

from .guards import (ValidationError, as_dict, as_int, as_list, as_number, as_uuid, clean_text, neutralize,
                     reject_unknown_keys, safe_user_text)
from .rubric_schema import SCALES, validate_discounts
from .weights import equal_weights, validate_weights

CATALOG_PATH = Path(__file__).resolve().parent.parent / "catalog" / "activity_types.json"

LIMITS = {
    "descriptionMin": 10, "descriptionMax": 2000,
    "durationMin": 5, "durationMax": 480,
    "totalPointsMin": 1, "totalPointsMax": 1000, "decimasMin": 0.1, "decimasMax": 6, "discountsMax": 6,
    "passPercentMin": 1, "passPercentMax": 100,
    "criteriaMin": 1, "criteriaMax": 12,
    "levelsMin": 2, "levelsMax": 6, "levelNameMax": 60,
    "rubricGuidanceMax": 1500,
    "peopleMin": 2, "peopleMax": 15, "defaultLevels": 3,
    "examQuestionCountMin": 1, "examQuestionCountMax": 10, "examQuestionPromptMax": 800,
    "dueDateMaxDays": 365,
}
DUE_DATE_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$")
MODALITIES = ["Individual", "Parejas", "Grupal"]


def load_activity_types() -> list[dict]:
    with open(CATALOG_PATH, encoding="utf-8") as catalog:
        return json.load(catalog)


def activity_type(type_id) -> dict:
    for item in load_activity_types():
        if item["id"] == type_id:
            return item
    raise ValidationError("Selecciona un tipo de actividad válido del catálogo.")


def document_title(kind: dict, course_name: str, proposed: str) -> str:
    """Algunos tipos (Examen) tienen título fijo con el nombre del curso; los demás usan el propuesto."""
    template = kind.get("tituloFijo")
    return template.format(curso=course_name)[:160].strip() if template and course_name else proposed


def validate_dynamic(kind: dict, dynamic_id, people):
    """Dinámica (solo tipos que la tienen, p. ej. Recreativa) y personas por grupo (solo si la dinámica lo pide)."""
    dynamics = kind.get("dinamicas") or []
    if not dynamics:
        if dynamic_id is not None or people is not None:
            raise ValidationError(f"La actividad «{kind['titulo']}» no usa dinámicas.")
        return None, None
    dynamic = next((item for item in dynamics if item["id"] == dynamic_id), None)
    if not dynamic:
        raise ValidationError("Selecciona una dinámica válida.")
    if dynamic["pidePersonas"]:
        return dynamic, as_int(people, "cantidad de personas por grupo", LIMITS["peopleMin"], LIMITS["peopleMax"])
    if people is not None:
        raise ValidationError(f"La dinámica «{dynamic['titulo']}» no usa cantidad de personas.")
    return dynamic, None


def validate_due_date(value, allow_past: bool = False) -> str:
    """Fecha límite de entrega en formato AAAA-MM-DDTHH:MM (hora local). Al generar debe ser futura."""
    if not isinstance(value, str) or not DUE_DATE_PATTERN.match(value):
        raise ValidationError("Indica una fecha límite de entrega válida (fecha y hora).")
    try:
        moment = datetime.strptime(value, "%Y-%m-%dT%H:%M")
    except ValueError:
        raise ValidationError("Indica una fecha límite de entrega válida (fecha y hora).") from None
    if not allow_past and moment <= datetime.now():
        raise ValidationError("La fecha límite de entrega debe ser posterior a la fecha actual.")
    if moment > datetime.now() + timedelta(days=LIMITS["dueDateMaxDays"]):
        raise ValidationError(f"La fecha límite no puede superar {LIMITS['dueDateMaxDays']} días desde hoy.")
    return value


def validate_schedule(kind: dict, duration, due_date, allow_past: bool = False):
    """Duración (Prueba, Laboratorio, Recreativa) o fecha límite (Tarea, Investigación), según el catálogo."""
    if kind.get("pideDuracion"):
        duration = as_int(duration, "duración (minutos)", LIMITS["durationMin"], LIMITS["durationMax"])
    elif duration is not None:
        raise ValidationError(f"La actividad «{kind['titulo']}» no usa duración.")
    if kind.get("pideFechaEntrega"):
        due_date = validate_due_date(due_date, allow_past)
    elif due_date is not None:
        raise ValidationError(f"La actividad «{kind['titulo']}» no usa fecha límite de entrega.")
    return duration, due_date


def validate_levels(raw_levels, expected_count=None) -> list[dict]:
    """Niveles de desempeño (creados por el Agente de Rúbricas o editados por el docente)."""
    from .schemas import text

    levels = as_list(raw_levels, "niveles de desempeño", LIMITS["levelsMin"], LIMITS["levelsMax"])
    if expected_count is not None and len(levels) != expected_count:
        raise ValidationError(f"se pidieron exactamente {expected_count} niveles y llegaron {len(levels)}")
    result = []
    for index, raw in enumerate(levels, start=1):
        level = as_dict(raw, f"nivel {index}")
        result.append({
            "id": f"N{index}",
            "nombre": text(level.get("nombre"), f"nombre del nivel {index}", LIMITS["levelNameMax"], 1),
            "porcentaje": as_number(level.get("porcentaje"), f"porcentaje del nivel {index}", 0, 100, 1),
        })
    if result[0]["porcentaje"] != 100:
        raise ValidationError("el primer nivel (el más alto) debe valer exactamente 100")
    if any(current["porcentaje"] >= previous["porcentaje"] for previous, current in zip(result, result[1:])):
        raise ValidationError("los porcentajes de los niveles deben ir de mayor a menor, sin repetirse")
    if len({level["nombre"].lower() for level in result}) != len(result):
        raise ValidationError("los nombres de los niveles no pueden repetirse")
    return result


def validate_question_plan(kind: dict, data: dict) -> tuple[str, int | None, list[str]]:
    """Cantidad de preguntas (siempre en Prueba, Tarea y Laboratorio) y, en creación detallada, una indicación por pregunta."""
    mode = data.get("examCreationMode", "general")
    if mode not in ("general", "detallada"):
        raise ValidationError("El modo de creación no es válido.")
    if not kind.get("preguntas"):
        return "general", None, []
    count = as_int(data.get("examQuestionCount"), "cantidad de preguntas", LIMITS["examQuestionCountMin"], LIMITS["examQuestionCountMax"])
    if mode == "general":
        return mode, count, []
    prompts = as_list(data.get("examQuestionPrompts") or [], "indicaciones de preguntas", count, count)
    return mode, count, [safe_user_text(item, f"indicación de la pregunta {index}", LIMITS["examQuestionPromptMax"], 5)
                         for index, item in enumerate(prompts, start=1)]


def validate_generation_request(payload, course_contents: list[str], fill_weights: bool = True) -> dict:
    """Valida todo lo que llega del wizard. `course_contents` proviene de la BD, nunca del cliente.
    `fill_weights=False` (reutilizar una actividad) no impone filas de rúbrica por pregunta: la actividad base manda."""
    data = as_dict(payload, "solicitud")
    reject_unknown_keys(data, {"courseId", "contentIndex", "activityDescription", "activityTypeId", "dynamicId",
                               "peoplePerGroup", "modality", "durationMinutes", "dueDate", "genderReviewEnabled",
                               "clarificationAnswers", "examCreationMode", "examQuestionCount",
                               "examQuestionPrompts", "rubric"}, "solicitud")
    if not course_contents:
        raise ValidationError("El curso no tiene contenidos identificados para crear actividades.")
    content_index = as_int(data.get("contentIndex"), "contenido", 0, len(course_contents) - 1)
    kind = activity_type(data.get("activityTypeId"))
    dynamic, people = validate_dynamic(kind, data.get("dynamicId"), data.get("peoplePerGroup"))
    duration, due_date = validate_schedule(kind, data.get("durationMinutes"), data.get("dueDate"))
    mode, count, prompts = validate_question_plan(kind, data)
    pace = kind.get("minutosPorPregunta")
    if count and pace and duration and count > duration // pace:
        raise ValidationError(f"Con {duration} minutos caben como máximo {max(duration // pace, 1)} preguntas (una cada {pace} minutos). "
                              "Reduce la cantidad de preguntas o aumenta la duración.")
    if kind["requiereRubrica"]:
        rubric = validate_rubric_params(data.get("rubric"), count, fill_weights)
    elif data.get("rubric") is not None:
        raise ValidationError(f"La actividad «{kind['titulo']}» no lleva rúbrica.")
    else:
        rubric = None
    modality = data.get("modality")
    if modality not in MODALITIES:
        raise ValidationError("Selecciona una modalidad válida.")
    gender_review = data.get("genderReviewEnabled", True)
    if not isinstance(gender_review, bool):
        raise ValidationError("«genderReviewEnabled» debe ser verdadero o falso.")
    clarification_answers = []
    for index, item in enumerate(as_list(data.get("clarificationAnswers") or [], "respuestas de aclaración", 0, 3), start=1):
        answer = as_dict(item, f"respuesta de aclaración {index}")
        clarification_answers.append({
            "questionId": clean_text(answer.get("questionId"), "identificador de pregunta", 20, 1, multiline=False),
            "answer": safe_user_text(answer.get("answer", ""), "respuesta de aclaración", 1000, 0),
        })
    return {
        "courseId": as_uuid(data.get("courseId"), "curso"),
        "content": clean_text(neutralize(str(course_contents[content_index])[:800]), "contenido", 800, multiline=False),
        "contentIndex": content_index,
        "description": safe_user_text(data.get("activityDescription"), "descripción de la actividad",
                                      LIMITS["descriptionMax"], LIMITS["descriptionMin"]),
        "activityType": kind,
        "dynamic": dynamic,
        "peoplePerGroup": people,
        "modality": modality,
        "durationMinutes": duration,
        "dueDate": due_date,
        "genderReviewEnabled": gender_review,
        "examCreationMode": mode,
        "examQuestionCount": count,
        "examQuestionPrompts": prompts,
        "clarificationAnswers": clarification_answers,
        "rubric": rubric,
    }


def validate_rubric_params(payload, question_count: int | None = None, fill_weights: bool = True) -> dict:
    """Parámetros del paso «Rúbrica» del wizard (también se usan para regenerar la rúbrica de una actividad).
    Escala «nota»: puntaje total y exigencia. Escala «décimas»: máximo de décimas (0,1 a 6,0), sin exigencia.
    Con `question_count` (Prueba, Tarea, Laboratorio) la rúbrica tiene una fila por pregunta, con su peso en %, más las
    filas extra que sume el docente; si no llegan pesos se reparten por igual. Por defecto 3 niveles."""
    rubric = as_dict(payload, "rúbrica")
    reject_unknown_keys(rubric, {"scale", "totalPoints", "passPercent", "criteriaCount", "levelCount", "guidance", "discounts",
                                 "discountsEnabled", "questionWeights", "extraCriteria"}, "rúbrica")
    scale = rubric.get("scale", "nota")
    if scale not in SCALES:
        raise ValidationError("Selecciona una escala válida: nota o décimas.")
    if scale == "decimas":
        total = as_number(rubric.get("totalPoints"), "máximo de décimas", LIMITS["decimasMin"], LIMITS["decimasMax"], 1)
        if rubric.get("passPercent") is not None:
            raise ValidationError("La escala en décimas no usa nivel de exigencia.")
        pass_percent = None
    else:
        total = as_int(rubric.get("totalPoints", 60), "puntaje total", LIMITS["totalPointsMin"], LIMITS["totalPointsMax"])
        pass_percent = as_int(rubric.get("passPercent", 50), "nivel de exigencia", LIMITS["passPercentMin"], LIMITS["passPercentMax"])
    guidance = rubric.get("guidance", "")
    # Los registros anteriores no tenían switch: una lista existente conserva su significado.
    # Los nuevos formularios siempre envían el booleano explícito.
    discounts_enabled = rubric.get("discountsEnabled", bool(rubric.get("discounts")))
    if not isinstance(discounts_enabled, bool):
        raise ValidationError("«discountsEnabled» debe ser verdadero o falso.")
    result = {
        "scale": scale,
        "totalPoints": total,
        "passPercent": pass_percent,
        "criteriaCount": None if rubric.get("criteriaCount") in (None, "") else as_int(rubric.get("criteriaCount"), "cantidad de criterios", LIMITS["criteriaMin"], LIMITS["criteriaMax"]),
        "levelCount": None if rubric.get("levelCount") in (None, "") else as_int(rubric.get("levelCount"), "cantidad de niveles", LIMITS["levelsMin"], LIMITS["levelsMax"]),
        "guidance": safe_user_text(guidance, "indicaciones para la rúbrica", LIMITS["rubricGuidanceMax"]) if guidance else "",
        "discounts": validate_discounts(rubric.get("discounts")) if discounts_enabled else [],
    }
    if "discountsEnabled" in rubric:
        result["discountsEnabled"] = discounts_enabled
    has_weights = rubric.get("questionWeights") is not None
    if has_weights and not question_count:
        raise ValidationError("Esta actividad no reparte el puntaje por pregunta.")
    if question_count and (has_weights or fill_weights):
        weighted = validate_weights(rubric if has_weights else {"questionWeights": equal_weights(question_count)}, question_count, LIMITS["criteriaMax"])
        result |= weighted | {"criteriaCount": question_count + len(weighted["extraCriteria"]),
                              "levelCount": result["levelCount"] or LIMITS["defaultLevels"]}
    return result


def course_context(course_row) -> dict:
    """Contexto mínimo del curso que se entrega a los agentes (solo lo necesario)."""
    return {
        "nombre": clean_text(neutralize((course_row["name"] or "")[:300]), "nombre del curso", 300, multiline=False),
        "codigo": clean_text(neutralize((course_row["code"] or "")[:40]), "código del curso", 40, multiline=False),
        "descripcion": clean_text(neutralize((course_row["description"] or "")[:2500]), "descripción del curso", 2500),
    }
