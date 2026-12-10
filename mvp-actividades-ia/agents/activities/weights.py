"""Peso de cada pregunta en la rúbrica: el docente da porcentajes y el código calcula los puntos.

Las preguntas son las primeras filas de la rúbrica (una por pregunta, nunca menos); el docente puede sumar filas extra
con nombre propio (p. ej. «Redacción»). Los pesos de todas las filas suman 100 %. Con eso los puntos salen de una
sola cuenta, en pasos de 0,5 (nota) o 0,05 (décimas), y siempre suman exactamente el total.
"""
from .guards import ValidationError, as_dict, as_int, as_list, safe_user_text

STEP = {"nota": 0.5, "decimas": 0.05}
EXTRA_NAME_MAX = 80


def allocate(weights: list[float], total: float, step: float) -> list[float]:
    """Reparte `total` en proporción a `weights`, en múltiplos de `step`, con suma exacta (mayor resto) y mínimo un paso."""
    units = round(total / step)
    weight_sum = sum(weights)
    if not weights or weight_sum <= 0 or units < len(weights):
        raise ValidationError("el total no alcanza para dar puntaje a cada fila")
    exact = [weight * units / weight_sum for weight in weights]
    given = [max(1, int(value)) for value in exact]
    while sum(given) < units:
        given[max(range(len(given)), key=lambda at: exact[at] - given[at])] += 1
    while sum(given) > units:
        candidates = [at for at in range(len(given)) if given[at] > 1]
        given[max(candidates, key=lambda at: given[at] - exact[at])] -= 1
    return [round(value * step, 2) for value in given]


def equal_weights(count: int) -> list[int]:
    base, extra = divmod(100, count)
    return [base + (1 if at < extra else 0) for at in range(count)]


def validate_weights(rubric: dict, question_count: int, criteria_max: int) -> dict:
    """`questionWeights` (uno por pregunta) y `extraCriteria` (filas extra con nombre y peso): suman 100 %."""
    weights = as_list(rubric.get("questionWeights"), "pesos de las preguntas", question_count, question_count)
    weights = [as_int(item, f"peso de la pregunta {at}", 1, 100) for at, item in enumerate(weights, start=1)]
    extras = []
    for at, raw in enumerate(as_list(rubric.get("extraCriteria") or [], "filas extra de la rúbrica", 0, max(criteria_max - question_count, 0)), start=1):
        row = as_dict(raw, f"fila extra {at}")
        extras.append({"nombre": safe_user_text(row.get("nombre"), f"nombre de la fila extra {at}", EXTRA_NAME_MAX, 2, multiline=False),
                       "peso": as_int(row.get("peso"), f"peso de la fila extra {at}", 1, 100)})
    if len({item["nombre"].lower() for item in extras}) != len(extras):
        raise ValidationError("las filas extra de la rúbrica no pueden repetir el nombre")
    total = sum(weights) + sum(item["peso"] for item in extras)
    if total != 100:
        raise ValidationError(f"los pesos de la rúbrica suman {total} % y deben sumar exactamente 100 %")
    return {"questionWeights": weights, "extraCriteria": extras}


def row_points(rubric: dict) -> dict | None:
    """Puntos por fila de la rúbrica: {'questions': [...], 'extras': [...]}; None si la rúbrica no usa pesos."""
    weights = rubric.get("questionWeights")
    if not weights:
        return None
    extras = rubric.get("extraCriteria") or []
    values = allocate([*weights, *(item["peso"] for item in extras)], rubric["totalPoints"], STEP[rubric.get("scale", "nota")])
    return {"questions": values[:len(weights)], "extras": values[len(weights):]}


def weights_from_parts(sections: list[dict]) -> list[int] | None:
    """Pesos (enteros, suman 100) que reproducen los puntos ya impresos en una prueba; None si no hay puntos."""
    totals = [round(sum(part["puntos"] for part in section.get("partes", [])), 2) for section in sections]
    if not totals or min(totals) <= 0:
        return None
    return [int(value) for value in allocate(totals, 100, 1)]


def fit_parts(sections: list, targets: list[float], step: float) -> None:
    """Ajusta, dentro de cada pregunta, los puntos de sus partes para que sumen el objetivo de esa pregunta.
    Los modelos fallan sumando; el código lo garantiza. Si algo no calza se deja intacto y la validación lo rechaza."""
    if not isinstance(sections, list) or len(sections) != len(targets):
        return
    for section, target in zip(sections, targets):
        parts = section.get("partes") if isinstance(section, dict) else None
        if not isinstance(parts, list) or not parts or not all(isinstance(part, dict) for part in parts):
            continue
        current = [part.get("puntos") for part in parts]
        if not all(type(value) in (int, float) and value > 0 for value in current) or len(parts) > round(target / step):
            continue
        for part, value in zip(parts, allocate(current, target, step)):
            part["puntos"] = value
