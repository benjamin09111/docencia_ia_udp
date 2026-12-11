"""Convierte un PDF o Word del docente en una actividad editable, avisando lo que no se pudo sacar del archivo."""
import base64
import os
import re
import unicodedata

from . import document_text, import_agent, points, store
from .guards import (ValidationError, as_dict, as_int, as_list, clean_text, forbidden_output, neutralize,
                     reject_unknown_keys)
from .params import (MODALITIES, activity_type, course_context, document_title, validate_rubric_params,
                     validate_schedule)
from .schemas import validate_activity_output

FIELDS = {"command", "owner", "courseId", "contentIndex", "activityTypeId", "modality", "durationMinutes", "dueDate",
          "totalPoints", "passPercent", "data", "filename"}
NO_KEY = "Pendiente: el archivo no traía pauta de corrección. Escríbela antes de corregir."
WHOLE_QUESTION = "Responde lo que pide el enunciado."
DEFAULTS = {"presentacion": "Lee con atención y responde lo que se pide.",
            "entrega": "Las respuestas a lo que pide este documento.",
            "instrucciones": ["Responde en el orden indicado."],
            "consideraciones": ["Pendiente: agrega las consideraciones (uso de IA, originalidad, formato)."]}
FIDELITY = 0.85
# El documento ya numera las partes: se quita el «a)», «1.» o viñeta que traiga el archivo.
ENUMERATOR = re.compile(r"^\s*(?:\(?[a-hA-H]\)|\d{1,2}[.)]|[ivx]{1,4}\)|[-•●])\s+")


def _request(payload: dict, contents: list[str]) -> dict:
    reject_unknown_keys(payload, FIELDS, "solicitud")
    if not contents:
        raise ValidationError("El curso no tiene contenidos identificados.")
    kind = activity_type(payload.get("activityTypeId"))
    if kind.get("guiaDocente"):
        raise ValidationError(f"Las actividades «{kind['titulo']}» no se pueden importar: créalas con el asistente.")
    duration, due_date = validate_schedule(kind, payload.get("durationMinutes"), payload.get("dueDate"), allow_past=True)
    if payload.get("modality") not in MODALITIES:
        raise ValidationError("Selecciona una modalidad válida.")
    index = as_int(payload.get("contentIndex"), "contenido", 0, len(contents) - 1)
    rubric = validate_rubric_params({"scale": "nota", "totalPoints": payload.get("totalPoints"),
                                     "passPercent": payload.get("passPercent"), "criteriaCount": None, "levelCount": None,
                                     "guidance": "", "discounts": []}) if kind["requiereRubrica"] else None
    return {"kind": kind, "contentIndex": index, "durationMinutes": duration, "dueDate": due_date, "rubric": rubric,
            "content": clean_text(neutralize(str(contents[index])[:800]), "contenido", 800, multiline=False),
            "modality": payload["modality"]}


def _words(text: str) -> list[str]:
    folded = "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c)).lower()
    return re.findall(r"[a-z0-9]{4,}", folded)


def _unfaithful(sections: list[dict], source: str) -> list[int]:
    """Preguntas cuyo texto trae muchas palabras que no están en el archivo (posible reescritura o invención)."""
    known = set(_words(source))
    flagged = []
    for number, section in enumerate(sections, start=1):
        written = " ".join([section["contenido"], *(part["texto"] for part in section.get("partes", [])),
                            section.get("pauta", ""), *section.get("especificaciones", [])])
        words = _words(written.replace(NO_KEY, "").replace(WHOLE_QUESTION, ""))
        if words and sum(word in known for word in words) / len(words) < FIDELITY:
            flagged.append(number)
    return flagged


def _score(sections: list[dict], total: int, missing_in: list[int], notes: list[str]) -> None:
    """Los puntajes escritos en el archivo se respetan; solo lo que falta se reparte."""
    parts = [part for section in sections for part in section["partes"]]
    written = [part for part in parts if part["puntos"]]
    missing = [part for part in parts if not part["puntos"]]
    found = round(sum(part["puntos"] for part in written), 2)
    for part in missing:
        part["puntos"] = 1
    questions = ", ".join(map(str, missing_in))
    if missing and points._scale(missing, round(total - found, 2)):
        notes.append(f"Sin puntaje en el archivo (pregunta {questions}): se repartieron los {total - found:g} puntos restantes.")
        return
    current = round(sum(part["puntos"] for part in parts), 2)
    if abs(current - total) > 0.01:
        points._scale(parts, total)
        notes.append(f"Los puntajes del archivo no calzaban con el total de {total} que indicaste y se ajustaron. Revísalos.")


def _normalize(raw: dict, request: dict, notes: list[str]) -> dict:
    """Completa en el código, de forma visible, lo que el archivo no traía; nunca se le pide a la IA que lo invente."""
    kind, exam = request["kind"], bool(request["kind"].get("puntajePorPregunta"))
    data = as_dict(raw, "importación")
    sections = [dict(as_dict(item, "pregunta")) for item in as_list(data.get("secciones"), "preguntas", 1, 10)]
    without_key, scores_missing = [], []
    for number, section in enumerate(sections, start=1):
        for key in ("especificaciones", "ejemplos", "partes", "pauta"):
            if not section.get(key):
                section.pop(key, None)
        if not exam:
            section.pop("partes", None)
            section.pop("pauta", None)
            continue
        section.pop("especificaciones", None)
        section.pop("ejemplos", None)
        parts = [dict(as_dict(part, "parte")) for part in as_list(section.get("partes") or [], "partes", 0, 6)]
        section["partes"] = parts or [{"texto": WHOLE_QUESTION, "puntos": None}]
        for part in section["partes"]:
            if type(part.get("puntos")) not in (int, float) or part["puntos"] <= 0:
                part["puntos"] = None
                scores_missing.append(number)
            if isinstance(part.get("texto"), str):
                part["texto"] = ENUMERATOR.sub("", part["texto"])
        if not section.get("pauta"):
            section["pauta"] = NO_KEY
            without_key.append(number)
    if exam:
        _score(sections, request["rubric"]["totalPoints"], sorted(set(scores_missing)), notes)
    if without_key:
        notes.append(f"Sin pauta en el archivo (pregunta {', '.join(map(str, without_key))}): quedó marcada como pendiente.")
    handout = {"secciones": sections}
    for key in ("presentacion", "entrega", "instrucciones"):
        handout[key] = data.get(key) or DEFAULTS[key]
        if not data.get(key):
            notes.append(f"El archivo no traía «{key}»: se puso un texto genérico.")
    handout["consideraciones"] = (data.get("consideraciones") or DEFAULTS["consideraciones"]) if kind.get("consideraciones") else []
    if kind.get("consideraciones") and not data.get("consideraciones"):
        notes.append("El archivo no traía consideraciones: complétalas antes de entregar.")
    title = data.get("titulo") or sections[0].get("titulo")
    return {"titulo": title, "objetivo": data.get("objetivo") or f"Evaluar: {request['content']}"[:800],
            "guiaDocente": None, "entregable": handout}


def _filename(value) -> str:
    name = clean_text(os.path.basename(str(value or "archivo"))[-120:], "nombre del archivo", 120, 0, multiline=False)
    return "archivo" if not name or forbidden_output(name) else name


def import_activity(connection, owner: str, payload: dict, row: dict, spend_guard, build_rubric) -> dict:
    request = _request(payload, store.course_contents(row))
    try:
        data = base64.b64decode(payload.get("data") or "", validate=True)
    except (ValueError, TypeError):
        raise ValidationError("El archivo no se recibió correctamente.") from None
    text, removed = document_text.extract(data)
    spend_guard(connection, owner)
    notes: list[str] = []

    def validate(raw):
        notes.clear()
        kind = request["kind"]
        total = request["rubric"]["totalPoints"] if kind.get("puntajePorPregunta") else None
        return validate_activity_output(_normalize(raw, request, notes), request["durationMinutes"], kind, total_points=total)

    output = import_agent.transcribe(text, request["kind"], validate)
    output["titulo"] = document_title(request["kind"], course_context(row)["nombre"], output["titulo"])
    for number in _unfaithful(output["entregable"]["secciones"], text):
        notes.insert(0, f"Compara la pregunta {number} con tu archivo: parte del texto no coincide.")
    if removed:
        notes.append("Se omitieron enlaces, correos o frases que no se pueden enviar a la IA.")
    notes.append("Las imágenes del archivo no se importan: agrégalas en «Editar contenido».")
    kind = request["kind"]
    rubric = None
    if request["rubric"]:
        rubric = build_rubric(row, request, output)
        notes.append("La rúbrica la propuso la IA a partir de tu actividad: revísala.")
    document = {
        "actividad": {"titulo": output["titulo"], "objetivo": output["objetivo"], "contenido": request["content"],
                      "tipo": {"id": kind["id"], "nombre": kind["titulo"]}, "personasPorGrupo": None,
                      "modalidad": request["modality"], "duracionMinutos": request["durationMinutes"],
                      "fechaEntrega": request["dueDate"]},
        "guiaDocente": None, "entregable": output["entregable"], "rubrica": rubric,
        "importacion": {"archivo": _filename(payload.get("filename")), "avisos": notes},
    }
    params = {key: request[key] for key in ("content", "contentIndex", "modality", "durationMinutes", "dueDate", "rubric")} | {
        "description": f"Actividad importada desde un archivo del docente sobre: {request['content']}"[:600],
        "activityTypeId": kind["id"], "dynamicId": None, "peoplePerGroup": None, "genderReviewEnabled": True}
    return store.insert_activity(connection, owner, row["id"], params, document)
