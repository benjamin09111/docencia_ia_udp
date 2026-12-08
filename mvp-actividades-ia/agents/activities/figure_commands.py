"""Comandos de figuras con IA: diagrama (dibujado por nosotros), ilustración (modelo de imagen) y preguntas sobre una imagen.

Ninguno modifica el documento: crean la imagen o la propuesta y el docente decide al guardar.
"""
import os

from . import image_generation, images, store
from .diagram_agent import design_diagram
from .diagram_render import render_diagram, suggested_size
from .diagram_schema import TYPES as DIAGRAM_TYPES
from .guards import ValidationError, as_int, as_uuid, safe_user_text
from .params import course_context
from .vision_agent import propose_questions

AI_CAPTION = "Ilustración generada con IA"


def _section(activity: dict, index) -> dict:
    sections = activity["document"]["entregable"]["secciones"]
    position = as_int(index, "sección", 0, 9)
    return sections[position] if position < len(sections) else {}


def _image_budget(connection, owner: str) -> None:
    """Las ilustraciones cuestan más que el texto: tienen su propio tope diario (IMAGE_DAILY_LIMIT, 0 = sin tope)."""
    try:
        limit = int(os.environ.get("IMAGE_DAILY_LIMIT", "10"))
    except ValueError:
        limit = 10
    if limit > 0 and not store.register_run(connection, f"{owner}:imagen", limit):
        raise ValidationError(f"Alcanzaste el límite diario de {limit} ilustraciones con IA. Podrás crear más mañana.")


def diagram(connection, owner, activity, payload, spend_guard, course_row) -> dict:
    section = _section(activity, payload.get("sectionIndex"))
    request = safe_user_text(payload.get("request"), "pedido del diagrama", 600, 10)
    diagram_type = payload.get("diagramType", "auto")
    if diagram_type not in ("auto", *DIAGRAM_TYPES):
        raise ValidationError("Tipo de diagrama no válido.")
    images.require_room(connection, owner, activity["id"])
    spend_guard(connection, owner)
    spec = design_diagram(course_context(course_row), activity["document"]["actividad"], section, request, diagram_type)
    image = images.add(connection, owner, activity, render_diagram(spec), origin="ia")
    return {**image, "descripcion": spec["descripcion"], "leyenda": spec["leyenda"], "tamano": suggested_size(image["width"])}


def illustration(connection, owner, activity, payload) -> dict:
    request = safe_user_text(payload.get("request"), "pedido de la imagen", 600, 10)
    images.require_room(connection, owner, activity["id"])
    _image_budget(connection, owner)
    image = images.add(connection, owner, activity, image_generation.generate(request), origin="ia")
    description = " ".join(request.split())
    return {**image, "descripcion": description if len(description) <= 200 else description[:199] + "…",
            "leyenda": AI_CAPTION, "tamano": "mediana"}


def questions(connection, owner, activity, payload, spend_guard, course_row) -> dict:
    section = _section(activity, payload.get("sectionIndex"))
    count = as_int(payload.get("count"), "cantidad de preguntas", 1, 5)
    focus = safe_user_text(payload.get("focus") or "", "enfoque", 300, 0)
    row = images.rows(connection, owner, activity["id"]).get(as_uuid(payload.get("imageId"), "imagen"))
    if not row:
        raise ValidationError("La imagen no pertenece a esta actividad.")
    spend_guard(connection, owner)
    picture = images.image_storage.download(row["storage_path"])
    return propose_questions(course_context(course_row), activity["document"]["actividad"], section, picture,
                             row["content_type"], count, focus)
