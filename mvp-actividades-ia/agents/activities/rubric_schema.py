"""Rúbrica: validación estricta de la salida del agente, reglas de calidad deterministas y construcción final."""
import re
import unicodedata
from difflib import SequenceMatcher

from .guards import ValidationError, as_dict, as_list, as_number, clean_text, safe_user_text

SCALES = ("nota", "decimas")
UNITS = {"nota": "pts", "decimas": "décimas"}
MIN_DESCRIPTOR, MIN_TOP_DESCRIPTOR, MAX_SHARE, SIMILAR = 20, 40, 0.5, 0.88


def _text(value, field, max_length, min_length=1):
    from .schemas import text
    return text(value, field, max_length, min_length)


def _plain(value: str) -> str:
    folded = unicodedata.normalize("NFKD", value.lower())
    return re.sub(r"[^a-z0-9 ]", "", "".join(char for char in folded if not unicodedata.combining(char)))


def check_quality(criteria: list[dict], levels: list[dict], total: float, fixed_points: bool = False) -> None:
    """Reglas que no dependen del modelo: descriptores concretos, distintos entre niveles y puntajes repartidos."""
    names = [_plain(criterion["nombre"]) for criterion in criteria]
    if len(set(names)) != len(names):
        raise ValidationError("hay criterios con el mismo nombre; cada criterio debe evaluar algo distinto")
    for criterion in criteria:
        texts = [criterion["descriptores"][level["id"]] for level in levels]
        for level, descriptor in zip(levels, texts):
            minimum = MIN_TOP_DESCRIPTOR if level is levels[0] else MIN_DESCRIPTOR
            if len(descriptor) < minimum:
                raise ValidationError(f"el descriptor {level['id']} del criterio «{criterion['nombre']}» es demasiado breve: describe qué se observa "
                                      f"en el trabajo en ese nivel (mínimo {minimum} caracteres)")
        for previous, current in zip(texts, texts[1:]):
            if SequenceMatcher(None, _plain(previous), _plain(current)).ratio() > SIMILAR:
                raise ValidationError(f"los descriptores de niveles consecutivos del criterio «{criterion['nombre']}» son casi iguales; "
                                      "cada nivel debe nombrar qué falta o qué error aparece respecto del anterior")
    if not fixed_points and len(criteria) >= 3 and max(criterion["puntaje"] for criterion in criteria) > total * MAX_SHARE + 0.01:
        raise ValidationError(f"ningún criterio puede valer más de la mitad del total ({total * MAX_SHARE:g}); reparte mejor los puntajes")


def check_groups(criteria: list[dict]) -> None:
    """Agrupación opcional (p. ej. «Programa» e «Informe»): todos o ninguno, y cada grupo en filas contiguas."""
    groups = [criterion.get("grupo") for criterion in criteria]
    if not any(groups):
        return
    if not all(groups):
        raise ValidationError("si agrupas criterios, TODOS deben tener «grupo»; si no, ninguno")
    seen = []
    for group in groups:
        if not seen or seen[-1] != group:
            if group in seen:
                raise ValidationError("los criterios de un mismo grupo deben ir seguidos")
            seen.append(group)


def validate_criteria(raw_criteria, levels: list[dict], expected_count=None, scale: str = "nota") -> list[dict]:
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
        points = as_number(criterion.get("puntaje"), f"puntaje del criterio {index}", 0.01, 1000)
        if scale == "decimas" and abs(points * 20 - round(points * 20)) > 1e-6:
            raise ValidationError(f"el puntaje del criterio {index} debe ser múltiplo de 0,05 décimas")
        item = {
            "id": f"c{index}",
            "nombre": _text(criterion.get("nombre"), f"nombre del criterio {index}", 120, 2),
            "descripcion": _text(criterion.get("descripcion", ""), f"descripción del criterio {index}", 400, 0),
            "puntaje": points,
            "descriptores": {level_id: _text(descriptors[level_id], f"descriptor {level_id} del criterio {index}", 340, 3)
                             for level_id in level_ids},
        }
        if criterion.get("grupo"):
            item["grupo"] = _text(criterion.get("grupo"), f"grupo del criterio {index}", 80, 2)
        result.append(item)
    check_groups(result)
    return result


def fix_rows(data: dict, rows: dict, extras: list[dict]) -> dict:
    """Con pesos por pregunta, los puntajes (y el nombre de las filas extra) los fija el código, no el modelo:
    el criterio N evalúa la pregunta N, y las filas extra van al final con el nombre que escribió el docente."""
    criteria = data.get("criterios")
    points, names = [*rows["questions"], *rows["extras"]], [*([None] * len(rows["questions"])), *(item["nombre"] for item in extras)]
    if not isinstance(criteria, list) or len(criteria) != len(points) or not all(isinstance(item, dict) for item in criteria):
        return data  # la validación habitual informa la cantidad esperada
    fixed = []
    for criterion, value, name in zip(criteria, points, names):
        item = {key: val for key, val in criterion.items() if key != "grupo"} | {"puntaje": value}
        fixed.append(item | ({"nombre": name} if name else {}))
    return data | {"criterios": fixed}


def validate_rubric_output(raw: dict, rubric_params: dict) -> tuple[list[dict], list[dict]]:
    """Salida del Agente de Rúbricas: niveles creados por el agente y criterios que suman el total."""
    from .params import validate_levels
    from .weights import row_points

    data = as_dict(raw, "rúbrica")
    rows = row_points(rubric_params)
    if rows:
        data = fix_rows(data, rows, rubric_params.get("extraCriteria") or [])
    levels = validate_levels(data.get("niveles"), rubric_params["levelCount"])
    criteria = validate_criteria(data.get("criterios"), levels, rubric_params["criteriaCount"], rubric_params.get("scale", "nota"))
    total = round(sum(criterion["puntaje"] for criterion in criteria), 2)
    if abs(total - rubric_params["totalPoints"]) > 0.01:
        raise ValidationError(f"los puntajes de los criterios suman {total:g} y deben sumar exactamente {rubric_params['totalPoints']:g}")
    check_quality(criteria, levels, rubric_params["totalPoints"], fixed_points=bool(rows))
    return levels, criteria


def validate_discounts(raw) -> list[dict]:
    """Descuentos y condiciones: los escribe el docente (nunca un agente) y se muestran en la rúbrica."""
    result = []
    for number, item in enumerate(as_list(raw or [], "descuentos y condiciones", 0, 6), start=1):
        row = as_dict(item, f"descuento {number}")
        if not str(row.get("situacion", "")).strip() and not str(row.get("cambio", "")).strip():
            continue
        result.append({"situacion": safe_user_text(row.get("situacion"), f"situación {number}", 240, 3, multiline=False),
                       "cambio": safe_user_text(row.get("cambio", ""), f"cambio en la nota {number}", 240, 0, multiline=False)})
    return result


def build_rubric(levels: list[dict], criteria: list[dict], pass_percent, scale: str = "nota", discounts=()) -> dict:
    """Rúbrica final. Totales y puntaje de aprobación se calculan, nunca los decide el modelo.
    En «décimas» no hay exigencia ni aprobación: el puntaje se suma a la nota."""
    total = round(sum(criterion["puntaje"] for criterion in criteria), 2)
    decimals = scale == "decimas"
    return {
        "escala": scale,
        "puntajeTotal": total,
        "exigencia": None if decimals else pass_percent,
        "puntajeAprobacion": None if decimals else round(total * pass_percent / 100, 2),
        "niveles": levels,
        "criterios": criteria,
        "descuentos": list(discounts),
    }


def parse_edited_rubric(rubric: dict, validate_levels) -> dict:
    """Rúbrica editada por el docente (PUT): se revalida y se recalculan los derivados."""
    scale = rubric.get("escala", "nota")
    if scale not in SCALES:
        raise ValidationError("La escala de la rúbrica no es válida.")
    levels = validate_levels(rubric.get("niveles"))
    criteria = validate_criteria(rubric.get("criterios"), levels, None, scale)
    pass_percent = None if scale == "decimas" else as_number(rubric.get("exigencia"), "exigencia", 1, 100, 1)
    return build_rubric(levels, criteria, pass_percent, scale, validate_discounts(rubric.get("descuentos")))
