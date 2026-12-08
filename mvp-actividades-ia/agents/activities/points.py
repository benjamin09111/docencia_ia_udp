"""Reparto de puntajes en versiones nuevas de una prueba.

Al agregar o quitar preguntas los modelos fallan sumando, así que la suma la garantiza el código: las preguntas que
quedaron iguales conservan sus puntos y las demás se escalan (en pasos de 0,5) hasta completar el total.
"""
import copy

STEP = 0.5


def _text(section: dict) -> str:
    return " ".join(str(section.get("contenido", "")).split())


def _parts(section) -> list[dict]:
    parts = section.get("partes") if isinstance(section, dict) else None
    if not isinstance(parts, list):
        return []
    return [part for part in parts if isinstance(part, dict) and type(part.get("puntos")) in (int, float) and part["puntos"] > 0]


def _scale(parts: list[dict], target: float) -> bool:
    """Reparte `target` en proporción a los puntos actuales. False si no alcanza para dar algo a cada parte."""
    if target < STEP * len(parts):
        return False
    current = sum(part["puntos"] for part in parts)
    values = [max(STEP, round(part["puntos"] * target / current / STEP) * STEP) for part in parts]
    difference = round(target - sum(values), 2)
    while abs(difference) >= 0.01:
        # El sobrante o faltante del redondeo se ajusta en la parte más grande, de medio punto en medio punto.
        index = max(range(len(values)), key=values.__getitem__)
        change = difference if abs(difference) < STEP else (STEP if difference > 0 else -STEP)
        values[index] = round(values[index] + change, 2)
        difference = round(difference - change, 2)
    if min(values) <= 0:
        return False
    for part, value in zip(parts, values):
        part["puntos"] = value
    return True


def restore(raw, keep: dict) -> None:
    """Devuelve a su posición, tal como estaban, las secciones que el docente marcó para no cambiar."""
    handout = raw.get("entregable") if isinstance(raw, dict) else None
    sections = handout.get("secciones") if isinstance(handout, dict) else None
    if not isinstance(sections, list):
        return
    for index in sorted(keep):
        original = copy.deepcopy(keep[index])
        if index < len(sections):
            sections[index] = original
        else:
            sections.append(original)


def rebalance(raw, base: dict, total: float) -> None:
    """Ajusta en el lugar los puntos de la salida del agente. Lo mal formado se deja para que lo rechace el validador."""
    handout = raw.get("entregable") if isinstance(raw, dict) else None
    sections = handout.get("secciones") if isinstance(handout, dict) else None
    if not isinstance(sections, list):
        return
    parts = [part for section in sections for part in _parts(section)]
    if not parts or abs(sum(part["puntos"] for part in parts) - total) < 0.01:
        return
    previous = {_text(section): _parts(section) for section in base["entregable"]["secciones"]}
    fixed, free = [], []
    for section in sections:
        current = _parts(section)
        before = previous.get(_text(section)) if isinstance(section, dict) else None
        if before and len(before) == len(current):
            for part, old in zip(current, before):
                part["puntos"] = old["puntos"]
            fixed += current
        else:
            free += current
    if not free or not _scale(free, round(total - sum(part["puntos"] for part in fixed), 2)):
        _scale(parts, total)
