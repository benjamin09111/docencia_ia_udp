"""Esquema estricto de un diagrama: el agente entrega datos (nunca código) y aquí se valida todo antes de dibujar."""
import re

from .guards import ValidationError, as_dict, as_list
from .schemas import text

TYPES = ("flujo", "secuencia", "clases")
SHAPES = ("proceso", "decision", "inicio_fin", "datos")
RELATIONS = ("herencia", "asociacion", "composicion", "agregacion", "dependencia")
ID_PATTERN = re.compile(r"^[A-Za-z0-9_]{1,24}$")


def _items(raw, field, minimum, maximum):
    return [as_dict(item, f"{field} {number}") for number, item in enumerate(as_list(raw, field, minimum, maximum), start=1)]


def _identified(items, field):
    seen = set()
    for item in items:
        value = item.get("id")
        if not isinstance(value, str) or not ID_PATTERN.match(value) or value in seen:
            raise ValidationError(f"cada elemento de «{field}» necesita un «id» único, corto y sin espacios")
        seen.add(value)
    return seen


def _links(raw, field, ids, maximum, allow_self=False):
    links = _items(raw, field, 1, maximum)
    for link in links:
        if link.get("de") not in ids or link.get("a") not in ids:
            raise ValidationError(f"en «{field}», «de» y «a» deben ser ids existentes")
        if not allow_self and link["de"] == link["a"]:
            raise ValidationError(f"en «{field}» un elemento no puede conectarse consigo mismo")
    return links


def _flow(data) -> dict:
    nodes = _items(data.get("nodos"), "nodos", 2, 12)
    ids = _identified(nodes, "nodos")
    return {
        "nodos": [{"id": node["id"], "texto": text(node.get("texto"), "texto del nodo", 60, 1),
                   "forma": node.get("forma") if node.get("forma") in SHAPES else "proceso"} for node in nodes],
        "conexiones": [{"de": link["de"], "a": link["a"], "texto": text(link.get("texto") or "", "texto de la conexión", 28, 0)}
                       for link in _links(data.get("conexiones"), "conexiones", ids, 18)],
    }


def _sequence(data) -> dict:
    people = _items(data.get("participantes"), "participantes", 2, 6)
    ids = _identified(people, "participantes")
    return {
        "participantes": [{"id": item["id"], "nombre": text(item.get("nombre"), "nombre del participante", 30, 1)} for item in people],
        "mensajes": [{"de": link["de"], "a": link["a"], "retorno": link.get("retorno") is True,
                      "texto": text(link.get("texto"), "texto del mensaje", 48, 1)}
                     for link in _links(data.get("mensajes"), "mensajes", ids, 14, allow_self=True)],
    }


def _classes(data) -> dict:
    classes = _items(data.get("clases"), "clases", 1, 8)
    ids = _identified(classes, "clases")

    def members(item, key):
        return [text(value, f"{key} de la clase", 40, 1) for value in as_list(item.get(key) or [], key, 0, 7)]

    relations = data.get("relaciones") or []
    return {
        "clases": [{"id": item["id"], "nombre": text(item.get("nombre"), "nombre de la clase", 30, 1),
                    "atributos": members(item, "atributos"), "metodos": members(item, "metodos")} for item in classes],
        "relaciones": [{"de": link["de"], "a": link["a"], "tipo": link.get("tipo") if link.get("tipo") in RELATIONS else "asociacion",
                        "texto": text(link.get("texto") or "", "texto de la relación", 24, 0)}
                       for link in (_links(relations, "relaciones", ids, 12) if relations else [])],
    }


def _summary(value, field, limit, minimum):
    """Textos informativos: si vienen largos se recortan, en vez de pagar otro intento al modelo."""
    if isinstance(value, str) and len(value) > limit:
        value = value[:limit - 1].rsplit(" ", 1)[0] + "…"
    return text(value, field, limit, minimum)


def validate_diagram(raw, requested: str) -> dict:
    data = as_dict(raw, "diagrama")
    kind = data.get("tipo")
    if kind not in TYPES or (requested != "auto" and kind != requested):
        raise ValidationError(f"«tipo» debe ser {requested if requested != 'auto' else ' o '.join(TYPES)}")
    body = {"flujo": _flow, "secuencia": _sequence, "clases": _classes}[kind](data)
    return {"tipo": kind, "descripcion": _summary(data.get("descripcion"), "descripcion", 200, 10),
            "leyenda": _summary(data.get("leyenda") or "", "leyenda", 120, 0), **body}
