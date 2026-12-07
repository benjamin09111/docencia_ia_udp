"""Persistencia de actividades en SQLite. La tabla `courses` (zona protegida) solo se lee."""
import json
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path


def connect(database_path: str) -> sqlite3.Connection:
    Path(database_path).parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(database_path)
    connection.row_factory = sqlite3.Row
    connection.execute("""
        CREATE TABLE IF NOT EXISTS activities (
            id TEXT PRIMARY KEY,
            owner TEXT NOT NULL,
            course_id TEXT NOT NULL,
            title TEXT NOT NULL,
            params TEXT NOT NULL,
            document TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
    """)
    connection.execute("CREATE INDEX IF NOT EXISTS idx_activities_owner_course ON activities (owner, course_id)")
    connection.execute("CREATE TABLE IF NOT EXISTS usage (owner TEXT NOT NULL, day TEXT NOT NULL, runs INTEGER NOT NULL, "
                       "PRIMARY KEY (owner, day))")
    return connection


def register_run(connection, owner: str, limit: int) -> bool:
    """Cuenta una ejecución de agentes del día (tope de gasto por docente). False si ya alcanzó el límite.
    Se confirma al instante: una ejecución que falla en mitad de camino igual cuenta (pudo consumir IA)."""
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    row = connection.execute("SELECT runs FROM usage WHERE owner = ? AND day = ?", (owner, day)).fetchone()
    if row and row["runs"] >= limit:
        return False
    connection.execute("INSERT INTO usage (owner, day, runs) VALUES (?, ?, 1) ON CONFLICT(owner, day) DO UPDATE SET runs = runs + 1",
                       (owner, day))
    connection.commit()
    return True


def get_course(connection, owner: str, course_id: str):
    """Lectura de solo lectura del curso; siempre filtrada por dueño."""
    try:
        row = connection.execute("SELECT id, name, code, description, contents FROM courses WHERE id = ? AND owner = ?",
                                 (course_id, owner)).fetchone()
    except sqlite3.OperationalError:
        return None  # Aún no existe la tabla de cursos.
    return row


def course_contents(row) -> list[str]:
    try:
        contents = json.loads(row["contents"] or "[]")
    except json.JSONDecodeError:
        return []
    return [str(item) for item in contents if str(item).strip()] if isinstance(contents, list) else []


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def serialize(row, include_document: bool = True) -> dict:
    result = {"id": row["id"], "courseId": row["course_id"], "title": row["title"],
              "createdAt": row["created_at"], "updatedAt": row["updated_at"]}
    if include_document:
        result["document"] = json.loads(row["document"])
        result["rubricParams"] = rubric_params(json.loads(row["params"]), result["document"])
    return result


def rubric_params(params: dict, document: dict):
    """Parámetros de rúbrica usados la última vez (para precargar el paso «Rúbrica» al editar)."""
    rubric_doc = document.get("rubrica")
    if not rubric_doc:
        return None
    rubric = params.get("rubric") or {}
    scale = rubric.get("scale", rubric_doc.get("escala", "nota"))
    return {
        "scale": scale,
        "totalPoints": rubric.get("totalPoints", rubric_doc["puntajeTotal"]),
        "passPercent": None if scale == "decimas" else rubric.get("passPercent", rubric_doc.get("exigencia")),
        "criteriaCount": rubric.get("criteriaCount", len(rubric_doc["criterios"])),
        "levelCount": rubric.get("levelCount", len(rubric_doc["niveles"])),
        "guidance": rubric.get("guidance", ""),
        "discounts": rubric.get("discounts", rubric_doc.get("descuentos", [])),
    }


def insert_activity(connection, owner: str, course_id: str, params: dict, document: dict) -> dict:
    activity_id, timestamp = str(uuid.uuid4()), now()
    connection.execute("INSERT INTO activities (id, owner, course_id, title, params, document, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                       (activity_id, owner, course_id, document["actividad"]["titulo"], json.dumps(params, ensure_ascii=False),
                        json.dumps(document, ensure_ascii=False), timestamp, timestamp))
    return find_activity(connection, owner, activity_id)


def find_activity(connection, owner: str, activity_id: str):
    row = connection.execute("SELECT * FROM activities WHERE id = ? AND owner = ?", (activity_id, owner)).fetchone()
    return serialize(row) if row else None


def list_activities(connection, owner: str, course_id: str) -> list[dict]:
    rows = connection.execute("SELECT * FROM activities WHERE owner = ? AND course_id = ? ORDER BY created_at DESC",
                              (owner, course_id)).fetchall()
    return [serialize(row, include_document=False) for row in rows]


def update_activity(connection, owner: str, activity_id: str, document: dict, params=None):
    cursor = connection.execute("UPDATE activities SET title = ?, document = ?, updated_at = ? WHERE id = ? AND owner = ?",
                                (document["actividad"]["titulo"], json.dumps(document, ensure_ascii=False), now(), activity_id, owner))
    if params is not None and cursor.rowcount:
        connection.execute("UPDATE activities SET params = ? WHERE id = ? AND owner = ?",
                           (json.dumps(params, ensure_ascii=False), activity_id, owner))
    return find_activity(connection, owner, activity_id) if cursor.rowcount else None


def stored_params(connection, owner: str, activity_id: str) -> dict:
    row = connection.execute("SELECT params FROM activities WHERE id = ? AND owner = ?", (activity_id, owner)).fetchone()
    return json.loads(row["params"]) if row else {}


def delete_activity(connection, owner: str, activity_id: str) -> bool:
    return connection.execute("DELETE FROM activities WHERE id = ? AND owner = ?", (activity_id, owner)).rowcount > 0
