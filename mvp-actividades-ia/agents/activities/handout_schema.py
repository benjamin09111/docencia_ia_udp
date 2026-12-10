"""Entregable del estudiante: secciones con estructura (especificaciones, ejemplos, partes con puntaje y pauta)."""
import re

from .guards import ValidationError, as_dict, as_list, as_number, as_uuid, reject_unknown_keys

HANDOUT_KEYS = {"presentacion", "secciones", "instrucciones", "entrega", "consideraciones"}
SECTION_KEYS = {"titulo", "contenido", "especificaciones", "ejemplos", "partes", "pauta"}
EXAMPLE_KEYS = {"entrada", "salida", "explicacion"}
PART_KEYS = {"texto", "puntos"}
IMAGE_KEYS = {"id", "descripcion", "leyenda", "tamano"}
IMAGE_SIZES = ("pequena", "mediana", "completa")
MAX_IMAGES_PER_SECTION, MAX_IMAGES = 3, 8
# El documento ya imprime el puntaje de cada ítem: se quita un «(8 puntos)» escrito al final del texto.
WRITTEN_SCORE = re.compile(r"\s*[(\[]\s*\d+(?:[.,]\d+)?\s*(?:puntos?|pts?\.?)\s*[)\]](?=\s*\.?\s*$)", re.IGNORECASE)


def _text(value, field, max_length, min_length=1, keep_indent=False):
    from .schemas import text
    return text(value, field, max_length, min_length, keep_indent=keep_indent)


def validate_considerations(raw, required: bool) -> list[str]:
    """Consideraciones (uso de IA, plagio, formato...): obligatorias solo en tipos que las piden (Tarea)."""
    if not required:
        if raw not in (None, []):
            raise ValidationError("este tipo de actividad no lleva consideraciones: devuelve \"consideraciones\": []")
        return []
    return [_text(item, "consideraciones", 300, 3) for item in as_list(raw, "consideraciones", 1, 8)]


def _examples(raw, index) -> list[dict]:
    result = []
    for number, item in enumerate(as_list(raw or [], f"ejemplos de la sección {index}", 0, 4), start=1):
        example = as_dict(item, f"ejemplo {number}")
        reject_unknown_keys(example, EXAMPLE_KEYS, f"ejemplo {number}")
        result.append({"entrada": _text(example.get("entrada"), f"entrada del ejemplo {number}", 700, 1, keep_indent=True),
                       "salida": _text(example.get("salida"), f"salida del ejemplo {number}", 700, 1, keep_indent=True),
                       "explicacion": _text(example.get("explicacion", ""), f"explicación del ejemplo {number}", 900, 0)})
    return result


def _parts(raw, index, scored: bool) -> list[dict]:
    if not scored:
        if raw not in (None, []):
            raise ValidationError("este tipo de actividad no lleva «partes» con puntaje: no las incluyas")
        return []
    result = []
    for number, item in enumerate(as_list(raw, f"partes de la pregunta {index}", 1, 6), start=1):
        part = as_dict(item, f"parte {number}")
        reject_unknown_keys(part, PART_KEYS, f"parte {number}")
        written = part.get("texto")
        if isinstance(written, str):
            written = WRITTEN_SCORE.sub("", written)
        result.append({"texto": _text(written, f"texto de la parte {number}", 700, 3),
                       "puntos": as_number(part.get("puntos"), f"puntos de la parte {number}", 0.1, 100)})
    return result


def _images(raw, index) -> list[dict]:
    result = []
    for number, item in enumerate(as_list(raw or [], f"imágenes de la sección {index}", 0, MAX_IMAGES_PER_SECTION), start=1):
        label = f"imagen {number} de la sección {index}"
        image = as_dict(item, label)
        reject_unknown_keys(image, IMAGE_KEYS, label)
        if image.get("tamano") not in IMAGE_SIZES:
            raise ValidationError(f"El tamaño de la {label} no es válido.")
        entry = {"id": as_uuid(image.get("id"), label), "tamano": image["tamano"],
                 "descripcion": _text(image.get("descripcion"), f"descripción de la {label}", 200, 3)}
        caption = _text(image.get("leyenda") or "", f"leyenda de la {label}", 200, 0)
        if caption:
            entry["leyenda"] = caption
        result.append(entry)
    return result


def validate_section(raw, index: int, kind: dict, allow_images: bool = False, require_key: bool = False) -> dict:
    section = as_dict(raw, f"sección {index}")
    # Solo el docente adjunta imágenes (edición manual): un agente que las devuelva es rechazado.
    reject_unknown_keys(section, SECTION_KEYS | ({"imagenes"} if allow_images else set()), f"sección {index}")
    scored, with_key = bool(kind.get("puntajePorPregunta")), bool(kind.get("pauta"))
    result = {"titulo": _text(section.get("titulo"), f"título de la sección {index}", 120, 2),
              "contenido": _text(section.get("contenido"), f"contenido de la sección {index}", 4000, 5, keep_indent=True)}
    specs = [_text(item, f"especificación de la sección {index}", 500, 3)
             for item in as_list(section.get("especificaciones") or [], f"especificaciones de la sección {index}", 0, 8)]
    examples, parts = _examples(section.get("ejemplos"), index), _parts(section.get("partes"), index, scored)
    key = section.get("pauta")
    if with_key and key in (None, "") and not (scored or require_key):
        key = None  # Tarea y Laboratorio antiguos, o importados, pueden no traer pauta; al generar sí es obligatoria.
    elif with_key:
        key = _text(key, f"pauta de la sección {index}", 4000, 5, keep_indent=True)
    elif key not in (None, ""):
        raise ValidationError("este tipo de actividad no lleva pauta de corrección: no incluyas «pauta»")
    for name, value in (("especificaciones", specs), ("ejemplos", examples), ("partes", parts), ("pauta", key if with_key else None)):
        if value:
            result[name] = value
    images = _images(section.get("imagenes"), index) if allow_images else []
    if images:
        result["imagenes"] = images
    return result


def check_plan(sections: list[dict], plan: dict) -> None:
    """Plan de creación: cantidad exacta de preguntas y, en pruebas, los puntos que suma cada una."""
    if plan.get("count") is not None and len(sections) != plan["count"]:
        raise ValidationError(f"se pidieron exactamente {plan['count']} preguntas y el agente generó {len(sections)}")
    for number, (section, target) in enumerate(zip(sections, plan.get("points") or []), start=1):
        scored = round(sum(part["puntos"] for part in section.get("partes", [])), 2)
        if abs(scored - target) > 0.01:
            raise ValidationError(f"las partes de la pregunta {number} suman {scored:g} y deben sumar exactamente {target:g}")


def validate_handout(raw, kind: dict, total_points=None, allow_images: bool = False, plan: dict | None = None) -> dict:
    """Entregable para el estudiante: el documento que lee y desarrolla (va al PDF).
    Con `plan` (generación) la cantidad de preguntas, sus puntos y la pauta son obligatorios."""
    handout = as_dict(raw, "entregable")
    reject_unknown_keys(handout, HANDOUT_KEYS, "entregable")
    sections = [validate_section(item, index, kind, allow_images, bool(plan and plan.get("key"))) for index, item in enumerate(
        as_list(handout.get("secciones", []), "secciones", 0, 10), start=1)]
    if sum(len(section.get("imagenes", [])) for section in sections) > MAX_IMAGES:
        raise ValidationError(f"Una actividad admite como máximo {MAX_IMAGES} imágenes.")
    if plan:
        check_plan(sections, plan)
    if kind.get("puntajePorPregunta") and sections and not (plan and plan.get("points")):
        scored = round(sum(part["puntos"] for section in sections for part in section.get("partes", [])), 2)
        if total_points is not None and abs(scored - total_points) > 0.01:
            raise ValidationError(f"los puntos de todas las partes suman {scored:g} y deben sumar exactamente {total_points:g}")
    return {
        "presentacion": _text(handout.get("presentacion"), "presentacion", 1500, 10),
        "secciones": sections,
        "instrucciones": [_text(item, "instrucciones", 800, 3) for item in as_list(handout.get("instrucciones"), "instrucciones", 1, 15)],
        "entrega": _text(handout.get("entrega"), "entrega", 1000, 5),
        "consideraciones": validate_considerations(handout.get("consideraciones"), bool(kind.get("consideraciones"))),
    }
