"""Reutilizar una actividad propia: copiarla tal cual (sin IA) o crear una versión nueva basada en ella.

La actividad original nunca se modifica. Las imágenes se duplican para que borrar una no afecte a la otra.
"""
import copy as copying
import logging

from . import images, renewal_report_agent, store
from .agent_base import AgentFailed, OutOfScope
from .guards import ValidationError, neutralize, reject_unknown_keys, safe_user_text
from .params import (LIMITS, MODALITIES, activity_type, course_context, document_title,
                     validate_generation_request)
from .schemas import validate_document

MODES = ("copia", "version")
MAX_CHANGES = 1500
FIELDS = {"command", "owner", "activityId", "mode", "courseId", "contentIndex", "modality", "durationMinutes",
          "dueDate", "changes", "keepImages", "keepSections"}
logger = logging.getLogger("activity_flow")


def request_from_stored(activity: dict, stored: dict) -> dict:
    """Parámetros del wizard con los que se creó la actividad, en el formato que valida `params`."""
    # Las actividades creadas antes de pedir la cantidad de preguntas la heredan de lo que ya tienen escrito.
    written = len(activity["document"].get("entregable", {}).get("secciones", [])) or None
    return {
        "courseId": activity["courseId"], "contentIndex": stored.get("contentIndex"),
        "activityDescription": stored.get("description"), "activityTypeId": stored.get("activityTypeId"),
        "dynamicId": stored.get("dynamicId"), "peoplePerGroup": stored.get("peoplePerGroup"),
        "modality": stored.get("modality"), "durationMinutes": stored.get("durationMinutes"),
        "dueDate": stored.get("dueDate"), "rubric": stored.get("rubric"),
        "genderReviewEnabled": stored.get("genderReviewEnabled", True),
        "clarificationAnswers": stored.get("clarificationAnswers", []),
        "examCreationMode": stored.get("examCreationMode", "general"),
        "examQuestionCount": stored.get("examQuestionCount") or written,
        "examQuestionPrompts": stored.get("examQuestionPrompts", []),
    }


def stored_from(params: dict) -> dict:
    return {key: value for key, value in params.items() if key not in ("activityType", "dynamic")} | {
        "activityTypeId": params["activityType"]["id"], "dynamicId": params["dynamic"]["id"] if params["dynamic"] else None}


def options(connection, owner: str, activity: dict) -> dict:
    """Datos para la pantalla «Reutilizar»: la actividad de origen y los cursos propios de destino."""
    actividad = activity["document"]["actividad"]
    kind = activity_type(actividad["tipo"]["id"])
    return {
        "source": {"id": activity["id"], "courseId": activity["courseId"], "title": activity["title"],
                   "tipo": actividad["tipo"]["nombre"], "contenido": actividad["contenido"], "modalidad": actividad["modalidad"],
                   "duracionMinutos": actividad["duracionMinutos"], "imagenes": len(images.referenced(activity["document"])),
                   "secciones": [section["titulo"] for section in activity["document"]["entregable"]["secciones"]],
                   "pideDuracion": bool(kind.get("pideDuracion")) and not kind.get("guiaDocente"),
                   "pideFechaEntrega": bool(kind.get("pideFechaEntrega"))},
        "courses": [{"id": row["id"], "name": row["name"], "code": row["code"], "contents": store.course_contents(row)}
                    for row in store.list_courses(connection, owner)],
        "modalities": MODALITIES,
        "limits": {"durationMin": LIMITS["durationMin"], "durationMax": LIMITS["durationMax"], "changesMax": MAX_CHANGES},
    }


def _rubric_request(activity: dict, stored: dict):
    """La rúbrica vigente manda sobre los parámetros originales: el docente pudo haberla editado."""
    rubric = activity["document"].get("rubrica")
    if not rubric:
        return None
    scale = rubric.get("escala", "nota")
    discounts = rubric.get("descuentos") or []
    return {
        "scale": scale,
        "totalPoints": rubric["puntajeTotal"] if scale == "decimas" else round(rubric["puntajeTotal"]),
        "passPercent": None if scale == "decimas" else round(rubric["exigencia"]),
        "criteriaCount": len(rubric["criterios"]), "levelCount": len(rubric["niveles"]),
        "guidance": (stored.get("rubric") or {}).get("guidance", ""),
        "discounts": discounts, "discountsEnabled": bool(discounts),
    }


def new_params(activity: dict, stored: dict, row: dict, payload: dict) -> dict:
    request = request_from_stored(activity, stored) | {
        "courseId": row["id"], "contentIndex": payload.get("contentIndex"), "rubric": _rubric_request(activity, stored),
        "dueDate": payload.get("dueDate"),
        "durationMinutes": activity["document"]["actividad"]["duracionMinutos"],
        # La cantidad de preguntas la manda la actividad base y lo que pida el docente, no el wizard original.
        "examCreationMode": "general", "examQuestionPrompts": [],
        "examQuestionCount": len(activity["document"]["entregable"]["secciones"]) or None,
    }
    if payload["mode"] == "version":
        request["modality"] = payload.get("modality")
        if payload.get("durationMinutes") is not None:
            request["durationMinutes"] = payload["durationMinutes"]
    else:
        request["modality"] = activity["document"]["actividad"]["modalidad"]
    return validate_generation_request(request, store.course_contents(row), fill_weights=False)


def _clean(value):
    if isinstance(value, str):
        return neutralize(value)
    if isinstance(value, list):
        return [_clean(item) for item in value]
    if isinstance(value, dict):
        return {key: _clean(item) for key, item in value.items()}
    return value


def base_for_agents(document: dict, keep_images: bool) -> dict:
    """La actividad anterior tal como la ven los agentes: sin identificadores; las figuras solo como descripción."""
    handout = copying.deepcopy(document["entregable"])
    for section in handout["secciones"]:
        pictures = section.pop("imagenes", [])
        if keep_images and pictures:
            section["figuras"] = [image["descripcion"] for image in pictures]
    return _clean({"titulo": document["actividad"]["titulo"], "objetivo": document["actividad"]["objetivo"],
                   "entregable": handout, "guiaDocente": document.get("guiaDocente")})


def kept_sections(source: dict, selected) -> dict:
    """Secciones que el docente marcó para dejar idénticas: las copia el código, no el modelo."""
    sections = source["entregable"]["secciones"]
    if selected is None:
        return {}
    if not isinstance(selected, list) or len(selected) > len(sections) or any(
            type(index) is not int or not 0 <= index < len(sections) for index in selected):
        raise ValidationError("La selección de preguntas que se mantienen no es válida.")
    return {index: {key: value for key, value in sections[index].items() if key != "imagenes"} for index in set(selected)}


def _for_report(document: dict) -> dict:
    activity = document["actividad"]
    return base_for_agents(document, False) | {"modalidad": activity["modalidad"], "duracionMinutos": activity["duracionMinutos"]}


def _requested(source: dict, params: dict, changes: str) -> str:
    """Todo lo que pidió el docente, incluido lo elegido en el formulario, para que el informe no lo dé por no pedido."""
    before = source["actividad"]
    asked = [changes] if changes else []
    if params["modality"] != before["modalidad"]:
        asked.append(f"La modalidad pasa de {before['modalidad']} a {params['modality']}.")
    if params["durationMinutes"] != before["duracionMinutos"]:
        asked.append(f"La duración pasa de {before['duracionMinutos']} a {params['durationMinutes']} minutos.")
    return " ".join(asked)


def _strip_images(document: dict) -> dict:
    bare = copying.deepcopy(document)
    for section in bare["entregable"]["secciones"]:
        section.pop("imagenes", None)
    return bare


def _save(connection, owner: str, source: dict, course_id: str, params: dict, document: dict, keep_images: bool) -> dict:
    """Guarda la actividad nueva y le duplica las imágenes. Si algo falla, no queda una actividad a medias."""
    created = store.insert_activity(connection, owner, course_id, params, _strip_images(document))
    if not (keep_images and images.referenced(source["document"])):
        return created
    try:
        cloned = images.clone(connection, owner, source, created)
        final = _strip_images(document)
        images.keep_images(cloned, final)
        return store.update_activity(connection, owner, created["id"], final)
    except Exception:
        connection.rollback()
        store.delete_activity(connection, owner, created["id"])
        images.purge_orphans(connection, owner)
        raise


def reuse(connection, owner: str, activity: dict, payload: dict, row: dict, spend_guard, build_document) -> dict:
    reject_unknown_keys(payload, FIELDS, "solicitud")
    if payload.get("mode") not in MODES:
        raise ValidationError("Elige si quieres copiar la actividad o crear una versión nueva.")
    keep_images = payload.get("keepImages", True)
    if not isinstance(keep_images, bool):
        raise ValidationError("«keepImages» debe ser verdadero o falso.")
    changes = payload.get("changes") or ""
    changes = safe_user_text(changes, "qué debe cambiar", MAX_CHANGES) if changes else ""
    stored = store.stored_params(connection, owner, activity["id"])
    params = new_params(activity, stored, row, payload)
    source = activity["document"]

    if payload["mode"] == "copia":
        document = copying.deepcopy(source)
        document.pop("renovacion", None)
        document.pop("importacion", None)
        document["actividad"] |= {"titulo": f"{document_title(activity_type(source['actividad']['tipo']['id']), course_context(row)['nombre'], source['actividad']['titulo'])[:150]} (copia)", "contenido": params["content"],
                                  "fechaEntrega": params["dueDate"]}
        document = validate_document(document)
        return _save(connection, owner, activity, row["id"], stored_from(params), document, keep_images)

    keep = kept_sections(source, payload.get("keepSections"))
    spend_guard(connection, owner)
    base = base_for_agents(source, keep_images)
    # El revisor y el auditor comparan contra la descripción: sin los cambios pedidos los «corregirían» de vuelta.
    asked = f"\nCambios pedidos para esta versión nueva (mandan sobre lo anterior): {changes}" if changes else ""
    fixed = f"\nQuedan idénticas, por decisión del docente: {', '.join(str(index + 1) for index in sorted(keep))}." if keep else ""
    def build():
        return build_document(row, params | {"description": params["description"] + asked + fixed}, base, changes,
                              source.get("rubrica"), keep)

    try:
        document = build()
    except OutOfScope as error:
        # La base es una actividad propia ya aceptada: un rechazo suele ser un tropiezo del modelo. Un reintento, no más.
        logger.warning("Versión nueva rechazada, se reintenta una vez. %s", error)
        document = build()
    try:
        # Sin figuras en ambos lados: se copian aparte y el informe no debe darlas por eliminadas.
        report = renewal_report_agent.compare(_for_report(source), _for_report(document), _requested(source, params, changes) + fixed)
    except (AgentFailed, OutOfScope):
        logger.warning("agente-comparacion: sin informe, se guarda la versión igualmente")
        report = None
    document["renovacion"] = {"origen": source["actividad"]["titulo"], "indicaciones": changes, "informe": report}
    return _save(connection, owner, activity, row["id"], stored_from(params), document, keep_images)
