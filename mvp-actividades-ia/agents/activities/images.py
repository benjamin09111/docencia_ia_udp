"""Imágenes de una actividad: alta, lectura, referencias dentro del documento y limpieza de archivos sin uso."""
import hashlib
import logging
import uuid

from . import image_storage
from .guards import ValidationError
from .image_processing import process_image

MAX_UPLOADS_PER_ACTIVITY = 24
logger = logging.getLogger("activity_flow")


def require_room(connection, owner: str, activity_id: str) -> None:
    """Se comprueba ANTES de gastar IA: no sirve pagar una imagen que no se podrá guardar."""
    if len(rows(connection, owner, activity_id)) >= MAX_UPLOADS_PER_ACTIVITY:
        raise ValidationError("Esta actividad tiene demasiadas imágenes. Guarda los cambios para liberar las que no usas.")


def add(connection, owner: str, activity: dict, data: bytes, origin: str = "docente") -> dict:
    purge_orphans(connection, owner)
    image = process_image(data)
    digest = hashlib.sha256(image["content"]).hexdigest()
    with connection.cursor() as cursor:
        cursor.execute("SELECT id::text, width, height FROM activity_images WHERE owner = %s AND activity_id = %s AND sha256 = %s",
                       (owner, activity["id"], digest))
        existing = cursor.fetchone()
        if existing:
            return existing
        cursor.execute("SELECT count(*) AS total FROM activity_images WHERE owner = %s AND activity_id = %s", (owner, activity["id"]))
        if cursor.fetchone()["total"] >= MAX_UPLOADS_PER_ACTIVITY:
            raise ValidationError("Esta actividad tiene demasiadas imágenes. Guarda los cambios para liberar las que no usas.")
        image_id = str(uuid.uuid4())
        path = f"{activity['id']}/{image_id}.{image['extension']}"
        image_storage.upload(path, image["content"], image["contentType"])
        cursor.execute(
            """INSERT INTO activity_images (id, owner, course_id, activity_id, storage_path, content_type,
                                            width, height, size_bytes, sha256, origin)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
            (image_id, owner, activity["courseId"], activity["id"], path, image["contentType"],
             image["width"], image["height"], len(image["content"]), digest, origin),
        )
    connection.commit()
    return {"id": image_id, "width": image["width"], "height": image["height"]}


def rows(connection, owner: str, activity_id: str) -> dict:
    with connection.cursor() as cursor:
        cursor.execute("SELECT id::text, storage_path, content_type FROM activity_images WHERE owner = %s AND activity_id = %s",
                       (owner, activity_id))
        return {row["id"]: row for row in cursor.fetchall()}


def referenced(document: dict) -> list[str]:
    sections = (document.get("entregable") or {}).get("secciones", [])
    return [image["id"] for section in sections for image in section.get("imagenes", [])]


def require_owned(connection, owner: str, activity_id: str, document: dict) -> None:
    """Un documento solo puede referir imágenes subidas por este docente a esta actividad."""
    wanted = set(referenced(document))
    if wanted and not wanted <= set(rows(connection, owner, activity_id)):
        raise ValidationError("El documento refiere una imagen que no existe en esta actividad.")


def contents(connection, owner: str, activity: dict) -> dict:
    """Bytes de las imágenes del documento, para el PDF y el Word."""
    wanted = referenced(activity["document"])
    if not wanted:
        return {}
    available = rows(connection, owner, activity["id"])
    return {image_id: image_storage.download(available[image_id]["storage_path"]) for image_id in wanted if image_id in available}


def keep_images(previous: dict, document: dict) -> None:
    """Al regenerar con IA, las imágenes del docente se conservan en la misma posición (o en la última sección)."""
    old = (previous.get("entregable") or {}).get("secciones", [])
    new = document["entregable"]["secciones"]
    if not new:
        return
    for index, section in enumerate(old):
        if section.get("imagenes"):
            target = new[min(index, len(new) - 1)]
            target["imagenes"] = [*target.get("imagenes", []), *section["imagenes"]]


def _delete(connection, found: list[dict]) -> None:
    if not found:
        return
    try:
        image_storage.remove([row["storage_path"] for row in found])
    except image_storage.StorageError as error:
        logger.warning("No se pudieron borrar imágenes, se reintentará después: %s", error)
        return
    with connection.cursor() as cursor:
        cursor.execute("DELETE FROM activity_images WHERE id = ANY(%s::uuid[])", ([row["id"] for row in found],))
    connection.commit()


def purge_unused(connection, owner: str, activity_id: str, document: dict) -> None:
    used = set(referenced(document))
    _delete(connection, [row for image_id, row in rows(connection, owner, activity_id).items() if image_id not in used])


def purge_orphans(connection, owner: str) -> None:
    """Imágenes cuya actividad ya no existe (actividad o curso eliminados)."""
    with connection.cursor() as cursor:
        cursor.execute(
            """SELECT i.id::text, i.storage_path FROM activity_images i
               WHERE i.owner = %s AND NOT EXISTS (SELECT 1 FROM activities a WHERE a.id = i.activity_id)""", (owner,))
        found = cursor.fetchall()
    _delete(connection, found)
