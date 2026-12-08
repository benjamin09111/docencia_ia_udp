"""«Mi agente»: aprende el estilo del docente a partir de sus pruebas y lo guarda como reglas visibles y editables."""
import base64
import re

from psycopg.types.json import Jsonb

from . import document_text, style_agent
from .guards import (ValidationError, as_dict, as_list, as_uuid, looks_like_injection, neutralize,
                     reject_unknown_keys, safe_user_text)

MAX_FILES, MAX_ACTIVITIES, MAX_SOURCES = 3, 5, 6
MAX_SAMPLE_CHARS = 8000
MAX_RULES, MIN_RULES, RULE_CHARS = 15, 3, 300
COPIED_WORDS = 8


def get(connection, owner: str) -> dict | None:
    with connection.cursor() as cursor:
        cursor.execute("SELECT rules, enabled, sources, updated_at FROM teacher_style WHERE owner = %s", (owner,))
        row = cursor.fetchone()
    if not row:
        return None
    return {"reglas": row["rules"], "activa": row["enabled"], "fuentes": row["sources"],
            "actualizada": row["updated_at"].isoformat()}


def active_rules(connection, owner: str) -> list[str]:
    guide = get(connection, owner)
    return guide["reglas"] if guide and guide["activa"] else []


def options(connection, owner: str) -> dict:
    with connection.cursor() as cursor:
        cursor.execute(
            """SELECT a.id::text AS id, a.title, c.name AS course FROM activities a JOIN courses c ON c.id = a.course_id
               WHERE a.owner = %s AND a.document ? 'entregable' ORDER BY a.updated_at DESC LIMIT 40""", (owner,))
        activities = [{"id": row["id"], "title": row["title"], "course": row["course"]} for row in cursor.fetchall()]
    return {"guide": get(connection, owner), "activities": activities,
            "limits": {"files": MAX_FILES, "activities": MAX_ACTIVITIES, "rules": MAX_RULES, "ruleChars": RULE_CHARS}}


def _from_activity(document: dict) -> str:
    """Enunciados e ítems de una actividad guardada (sin pauta ni textos genéricos de importación)."""
    handout = document["entregable"]
    lines = [document["actividad"]["titulo"]]
    if not document.get("importacion"):
        lines += [handout["presentacion"], handout["entrega"]]
    lines += handout["instrucciones"]
    for number, section in enumerate(handout["secciones"], start=1):
        lines += [f"Pregunta o problema {number}: {section['titulo']}", section["contenido"], *section.get("especificaciones", [])]
        lines += [f"- {part['texto']} ({part['puntos']:g} puntos)" for part in section.get("partes", [])]
    return "\n".join(neutralize(line, "") for line in lines)


def _samples(connection, owner: str, payload: dict) -> tuple[list[str], list[str]]:
    ids = [as_uuid(item, "actividad") for item in as_list(payload.get("activityIds") or [], "actividades", 0, MAX_ACTIVITIES)]
    files = as_list(payload.get("files") or [], "archivos", 0, MAX_FILES)
    if not 1 <= len(ids) + len(files) <= MAX_SOURCES:
        raise ValidationError(f"Elige entre 1 y {MAX_SOURCES} pruebas o actividades como ejemplo.")
    samples, names = [], []
    for activity_id in ids:
        with connection.cursor() as cursor:
            cursor.execute("SELECT title, document FROM activities WHERE id = %s AND owner = %s", (activity_id, owner))
            row = cursor.fetchone()
        if not row or "entregable" not in row["document"]:
            raise ValidationError("Una de las actividades elegidas no existe.")
        samples.append(_from_activity(row["document"])[:MAX_SAMPLE_CHARS])
        names.append(row["title"][:120])
    for item in files:
        entry = as_dict(item, "archivo")
        try:
            data = base64.b64decode(entry.get("data") or "", validate=True)
        except (ValueError, TypeError):
            raise ValidationError("Un archivo no se recibió correctamente.") from None
        samples.append(document_text.extract(data)[0][:MAX_SAMPLE_CHARS])
        names.append(neutralize(str(entry.get("filename") or "archivo")[-120:], "archivo"))
    return samples, names


def _ngrams(text: str) -> set[tuple]:
    words = re.findall(r"\w+", text.lower())
    return {tuple(words[index:index + COPIED_WORDS]) for index in range(len(words) - COPIED_WORDS + 1)}


def _validator(samples: list[str]):
    known = set().union(*(_ngrams(sample) for sample in samples))

    def validate(raw) -> list[str]:
        from .schemas import text

        rules = [text(item, "regla", RULE_CHARS, 10) for item in as_list(raw.get("reglas"), "reglas", MIN_RULES, MAX_RULES)]
        # Una regla que repite una frase entera de los ejemplos es contenido, no estilo: se descarta.
        rules = [rule for rule in rules if not looks_like_injection(rule) and not _ngrams(rule) & known]
        if len(rules) < MIN_RULES:
            raise ValidationError("describe el estilo con tus palabras, sin copiar frases de los ejemplos")
        return rules

    return validate


def _store(connection, owner: str, rules: list[str], enabled: bool, sources: list[str]) -> None:
    with connection.cursor() as cursor:
        cursor.execute(
            """INSERT INTO teacher_style (owner, rules, enabled, sources, updated_at) VALUES (%s, %s, %s, %s, now())
               ON CONFLICT (owner) DO UPDATE SET rules = excluded.rules, enabled = excluded.enabled,
               sources = excluded.sources, updated_at = now()""",
            (owner, Jsonb(rules), enabled, Jsonb(sources)))
    connection.commit()


def learn(connection, owner: str, payload: dict, spend_guard) -> dict:
    reject_unknown_keys(payload, {"command", "owner", "activityIds", "files"}, "solicitud")
    samples, names = _samples(connection, owner, payload)
    spend_guard(connection, owner)
    rules = style_agent.describe(samples, _validator(samples))
    _store(connection, owner, rules, True, names)
    return get(connection, owner)


def save(connection, owner: str, payload: dict) -> dict:
    """El docente corrige las reglas o apaga la guía. No usa IA."""
    reject_unknown_keys(payload, {"command", "owner", "rules", "enabled"}, "solicitud")
    rules = [safe_user_text(item, "regla", RULE_CHARS, 3, multiline=False)
             for item in as_list(payload.get("rules"), "reglas", 1, MAX_RULES)]
    if not isinstance(payload.get("enabled"), bool):
        raise ValidationError("«enabled» debe ser verdadero o falso.")
    previous = get(connection, owner)
    _store(connection, owner, rules, payload["enabled"], previous["fuentes"] if previous else [])
    return get(connection, owner)


def delete(connection, owner: str) -> dict:
    with connection.cursor() as cursor:
        cursor.execute("DELETE FROM teacher_style WHERE owner = %s", (owner,))
        deleted = cursor.rowcount > 0
    connection.commit()
    return {"deleted": deleted}
