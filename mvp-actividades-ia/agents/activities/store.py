"""Persistencia PostgreSQL/Supabase de cursos y actividades.

La conexión se obtiene exclusivamente de DATABASE_URL. Los documentos grandes y
los parámetros variables se almacenan como jsonb; el backend mantiene el control
de propietario en cada consulta.
"""
import os
from datetime import datetime, timezone

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb


def connect(_legacy_database_path=None):
    database_url = os.environ.get("DATABASE_URL", "").strip()
    if not database_url:
        raise RuntimeError("Falta configurar DATABASE_URL para Supabase.")
    return psycopg.connect(database_url, row_factory=dict_row)


def register_run(connection, owner: str, limit: int) -> bool:
    day = datetime.now(timezone.utc).date()
    with connection.cursor() as cursor:
        cursor.execute("SELECT runs FROM ai_usage WHERE owner = %s AND usage_day = %s FOR UPDATE", (owner, day))
        row = cursor.fetchone()
        if row and row["runs"] >= limit:
            return False
        cursor.execute(
            """INSERT INTO ai_usage (owner, usage_day, runs) VALUES (%s, %s, 1)
               ON CONFLICT (owner, usage_day) DO UPDATE SET runs = ai_usage.runs + 1""",
            (owner, day),
        )
    connection.commit()
    return True


def get_course(connection, owner: str, course_id: str):
    with connection.cursor() as cursor:
        cursor.execute(
            """SELECT id::text, name, code, description, contents
               FROM courses WHERE id = %s AND owner = %s""",
            (course_id, owner),
        )
        return cursor.fetchone()


def list_courses(connection, owner: str) -> list[dict]:
    with connection.cursor() as cursor:
        cursor.execute("SELECT id::text, name, code, contents FROM courses WHERE owner = %s ORDER BY created_at DESC", (owner,))
        return cursor.fetchall()


def course_contents(row) -> list[str]:
    contents = row.get("contents") if row else []
    return [str(item) for item in contents if str(item).strip()] if isinstance(contents, list) else []


def serialize(row, include_document: bool = True) -> dict:
    result = {
        "id": str(row["id"]), "courseId": str(row["course_id"]), "title": row["title"],
        "createdAt": row["created_at"].isoformat(), "updatedAt": row["updated_at"].isoformat(),
    }
    if include_document:
        document, params = row["document"], row["params"]
        result["document"] = document
        result["rubricParams"] = rubric_params(params, document)
        result["wizardParams"] = wizard_params(params)
    return result


def rubric_params(params: dict, document: dict):
    rubric_doc = document.get("rubrica")
    if not rubric_doc:
        return None
    rubric = params.get("rubric") or {}
    scale = rubric.get("scale", rubric_doc.get("escala", "nota"))
    result = {
        "scale": scale, "totalPoints": rubric.get("totalPoints", rubric_doc["puntajeTotal"]),
        "passPercent": None if scale == "decimas" else rubric.get("passPercent", rubric_doc.get("exigencia")),
        "criteriaCount": rubric.get("criteriaCount", len(rubric_doc["criterios"])),
        "levelCount": rubric.get("levelCount", len(rubric_doc["niveles"])),
        "guidance": rubric.get("guidance", ""), "discounts": rubric.get("discounts", rubric_doc.get("descuentos", [])),
    }
    if "discountsEnabled" in rubric:
        result["discountsEnabled"] = bool(rubric["discountsEnabled"])
    for key in ("questionWeights", "extraCriteria"):
        if key in rubric:
            result[key] = rubric[key]
    return result


def wizard_params(params: dict):
    return {key: params.get(key) for key in (
        "contentIndex", "description", "activityTypeId", "dynamicId", "peoplePerGroup",
        "modality", "durationMinutes", "dueDate", "genderReviewEnabled",
        "examCreationMode", "examQuestionCount", "examQuestionPrompts",
    )}


def insert_activity(connection, owner: str, course_id: str, params: dict, document: dict) -> dict:
    with connection.cursor() as cursor:
        cursor.execute(
            """INSERT INTO activities (owner, course_id, title, params, document)
               VALUES (%s, %s, %s, %s, %s) RETURNING id""",
            (owner, course_id, document["actividad"]["titulo"], Jsonb(params), Jsonb(document)),
        )
        activity_id = cursor.fetchone()["id"]
    connection.commit()
    return find_activity(connection, owner, str(activity_id))


def find_activity(connection, owner: str, activity_id: str):
    with connection.cursor() as cursor:
        cursor.execute(
            """SELECT id, course_id, title, created_at, updated_at, params, document
               FROM activities WHERE id = %s AND owner = %s""",
            (activity_id, owner),
        )
        row = cursor.fetchone()
    return serialize(row) if row else None


def list_activities(connection, owner: str, course_id: str) -> list[dict]:
    with connection.cursor() as cursor:
        cursor.execute(
            """SELECT id, course_id, title, created_at, updated_at
               FROM activities WHERE owner = %s AND course_id = %s ORDER BY created_at DESC""",
            (owner, course_id),
        )
        return [serialize(row, include_document=False) for row in cursor.fetchall()]


def update_activity(connection, owner: str, activity_id: str, document: dict, params=None):
    with connection.cursor() as cursor:
        if params is None:
            cursor.execute(
                """UPDATE activities SET title = %s, document = %s, updated_at = now()
                   WHERE id = %s AND owner = %s RETURNING id, course_id, title, created_at, updated_at, params, document""",
                (document["actividad"]["titulo"], Jsonb(document), activity_id, owner),
            )
        else:
            cursor.execute(
                """UPDATE activities SET title = %s, document = %s, params = %s, updated_at = now()
                   WHERE id = %s AND owner = %s RETURNING id, course_id, title, created_at, updated_at, params, document""",
                (document["actividad"]["titulo"], Jsonb(document), Jsonb(params), activity_id, owner),
            )
        row = cursor.fetchone()
    connection.commit()
    return serialize(row) if row else None


def stored_params(connection, owner: str, activity_id: str) -> dict:
    with connection.cursor() as cursor:
        cursor.execute("SELECT params FROM activities WHERE id = %s AND owner = %s", (activity_id, owner))
        row = cursor.fetchone()
    return row["params"] if row else {}


def delete_activity(connection, owner: str, activity_id: str) -> bool:
    with connection.cursor() as cursor:
        cursor.execute("DELETE FROM activities WHERE id = %s AND owner = %s", (activity_id, owner))
        deleted = cursor.rowcount > 0
    connection.commit()
    return deleted
