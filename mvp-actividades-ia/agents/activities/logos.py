"""Logo de los documentos: los de la plataforma (compartidos) o los que sube cada docente. Se elige uno para todo."""
import base64
import hashlib
import uuid

from . import image_storage
from .guards import ValidationError, as_uuid, neutralize
from .image_processing import process_image
from .pdf_base import ASSETS, INSTITUTION

PLATFORM = {item["id"]: item for item in INSTITUTION["logos"]}
DEFAULT = INSTITUTION["logos"][0]["id"]
MAX_LOGOS = 6


def _own(connection, owner: str) -> dict:
    with connection.cursor() as cursor:
        cursor.execute("""SELECT id::text, name, storage_path, content_type, sha256 FROM teacher_logos
                          WHERE owner = %s ORDER BY created_at""", (owner,))
        return {row["id"]: row for row in cursor.fetchall()}


def _selected(connection, owner: str, own: dict) -> str:
    with connection.cursor() as cursor:
        cursor.execute("SELECT logo_id FROM teacher_settings WHERE owner = %s", (owner,))
        row = cursor.fetchone()
    return row["logo_id"] if row and (row["logo_id"] in PLATFORM or row["logo_id"] in own) else DEFAULT


def _choose(connection, owner: str, logo_id: str) -> None:
    with connection.cursor() as cursor:
        cursor.execute("""INSERT INTO teacher_settings (owner, logo_id, updated_at) VALUES (%s, %s, now())
                          ON CONFLICT (owner) DO UPDATE SET logo_id = excluded.logo_id, updated_at = now()""",
                       (owner, logo_id))
    connection.commit()


def overview(connection, owner: str) -> dict:
    own = _own(connection, owner)
    return {"platform": [{"id": item["id"], "nombre": item["nombre"]} for item in PLATFORM.values()],
            "own": [{"id": row["id"], "nombre": row["name"]} for row in own.values()],
            "selected": _selected(connection, owner, own), "limit": MAX_LOGOS}


def add(connection, owner: str, payload: dict) -> dict:
    """Sube un logo propio y lo deja en uso."""
    try:
        data = base64.b64decode(payload.get("data") or "", validate=True)
    except (ValueError, TypeError):
        raise ValidationError("El logo no se recibió correctamente.") from None
    image = process_image(data)
    digest = hashlib.sha256(image["content"]).hexdigest()
    own = _own(connection, owner)
    logo_id = next((key for key, row in own.items() if row["sha256"] == digest), None)
    if not logo_id:
        if len(own) >= MAX_LOGOS:
            raise ValidationError(f"Puedes guardar hasta {MAX_LOGOS} logos. Borra uno para subir otro.")
        logo_id = str(uuid.uuid4())
        path = f"logos/{logo_id}.{image['extension']}"
        name = neutralize(str(payload.get("filename") or "")[:200].rsplit(".", 1)[0], "")[:60].strip() or "Mi logo"
        image_storage.upload(path, image["content"], image["contentType"])
        with connection.cursor() as cursor:
            cursor.execute("""INSERT INTO teacher_logos (id, owner, name, storage_path, content_type, sha256)
                              VALUES (%s, %s, %s, %s, %s, %s)""",
                           (logo_id, owner, name, path, image["contentType"], digest))
    _choose(connection, owner, logo_id)
    return overview(connection, owner)


def select(connection, owner: str, payload: dict) -> dict:
    logo_id = payload.get("logoId")
    if not isinstance(logo_id, str) or (logo_id not in PLATFORM and logo_id not in _own(connection, owner)):
        raise ValidationError("Ese logo no existe.")
    _choose(connection, owner, logo_id)
    return overview(connection, owner)


def delete(connection, owner: str, payload: dict) -> dict:
    """Solo los propios. Si estaba en uso, se vuelve al de la plataforma."""
    own = _own(connection, owner)
    row = own.get(as_uuid(payload.get("logoId"), "logo"))
    if not row:
        raise ValidationError("Ese logo no existe.")
    image_storage.remove([row["storage_path"]])
    with connection.cursor() as cursor:
        cursor.execute("DELETE FROM teacher_logos WHERE id = %s AND owner = %s", (row["id"], owner))
    connection.commit()
    return overview(connection, owner)


def content(connection, owner: str, payload: dict) -> dict:
    """Bytes de un logo para mostrarlo en pantalla: de la plataforma o propio."""
    logo_id = payload.get("logoId")
    if isinstance(logo_id, str) and logo_id in PLATFORM:
        data, content_type = (ASSETS / PLATFORM[logo_id]["archivo"]).read_bytes(), "image/png"
    else:
        row = _own(connection, owner).get(as_uuid(logo_id, "logo"))
        if not row:
            raise ValidationError("Ese logo no existe.")
        data, content_type = image_storage.download(row["storage_path"]), row["content_type"]
    return {"contentType": content_type, "data": base64.b64encode(data).decode("ascii")}


def selected_content(connection, owner: str) -> bytes | None:
    """Logo para PDF y Word. None = el de la plataforma por defecto."""
    own = _own(connection, owner)
    logo_id = _selected(connection, owner, own)
    if logo_id in own:
        return image_storage.download(own[logo_id]["storage_path"])
    return None if logo_id == DEFAULT else (ASSETS / PLATFORM[logo_id]["archivo"]).read_bytes()
