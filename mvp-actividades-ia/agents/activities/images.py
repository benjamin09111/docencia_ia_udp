"""Imágenes de una actividad: alta, lectura, referencias dentro del documento y limpieza de archivos sin uso."""
import copy
import hashlib
import logging
import uuid

from . import image_storage
from .guards import ValidationError
from .image_processing import process_image

MAX_UPLOADS_PER_ACTIVITY = 24
MAX_PER_SECTION = 3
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


def used(document: dict) -> list[str]:
    """Todo lo que el documento usa del almacenamiento: las figuras y, si lo hay, el logo propio."""
    logo = document.get("logo")
    return referenced(document) + ([logo["id"]] if logo else [])


def require_owned(connection, owner: str, activity_id: str, document: dict) -> None:
    """Un documento solo puede referir imágenes subidas por este docente a esta actividad."""
    wanted = set(used(document))
    if wanted and not wanted <= set(rows(connection, owner, activity_id)):
        raise ValidationError("El documento refiere una imagen que no existe en esta actividad.")


def contents(connection, owner: str, activity: dict, figures: bool = True) -> dict:
    """Bytes del logo y, con `figures`, de las imágenes del documento, para el PDF y el Word."""
    document = activity["document"]
    wanted = used(document) if figures else [document["logo"]["id"]] if document.get("logo") else []
    if not wanted:
        return {}
    available = rows(connection, owner, activity["id"])
    return {image_id: image_storage.download(available[image_id]["storage_path"]) for image_id in wanted if image_id in available}


def keep_images(previous: dict, document: dict) -> None:
    """Al regenerar con IA, el logo y las imágenes del docente se conservan (cada una en su posición o en la última)."""
    if previous.get("logo"):
        document["logo"] = previous["logo"]
    old = (previous.get("entregable") or {}).get("secciones", [])
    new = document["entregable"]["secciones"]
    if not new:
        return
    for index, section in enumerate(old):
        for image in section.get("imagenes", []):
            preferred = new[min(index, len(new) - 1)]
            # Si la sección ya está llena (la versión nueva tiene menos secciones), pasa a otra con espacio.
            target = next((item for item in [preferred, *new] if len(item.get("imagenes", [])) < MAX_PER_SECTION), preferred)
            target["imagenes"] = [*target.get("imagenes", []), image]


def clone(connection, owner: str, source: dict, target: dict) -> dict:
    """Duplica en `target` las imágenes que usa `source`. Devuelve el documento de origen con los nuevos identificadores."""
    available = rows(connection, owner, source["id"])
    document = copy.deepcopy(source["document"])
    figures = [reference for section in document["entregable"]["secciones"] for reference in section.get("imagenes", [])]
    copied = {}
    for reference in figures + ([document["logo"]] if document.get("logo") else []):
        if reference["id"] in copied:  # el mismo archivo como figura y como logo
            reference["id"] = copied[reference["id"]]
            continue
        row = available.get(reference["id"])
        if not row:
            raise ValidationError("Una imagen de la actividad original ya no existe. Quítala y guarda antes de reutilizar.")
        image_id = str(uuid.uuid4())
        path = f"{target['id']}/{image_id}.{row['storage_path'].rsplit('.', 1)[-1]}"
        image_storage.upload(path, image_storage.download(row["storage_path"]), row["content_type"])
        with connection.cursor() as cursor:
            cursor.execute(
                """INSERT INTO activity_images (id, owner, course_id, activity_id, storage_path, content_type,
                                                width, height, size_bytes, sha256, origin)
                   SELECT %s, owner, %s, %s, %s, content_type, width, height, size_bytes, sha256, origin
                   FROM activity_images WHERE id = %s AND owner = %s""",
                (image_id, target["courseId"], target["id"], path, reference["id"], owner))
        connection.commit()
        copied[reference["id"]] = image_id
        reference["id"] = image_id
    return document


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
    kept = set(used(document))
    _delete(connection, [row for image_id, row in rows(connection, owner, activity_id).items() if image_id not in kept])


def purge_orphans(connection, owner: str) -> None:
    """Imágenes cuya actividad ya no existe (actividad o curso eliminados)."""
    with connection.cursor() as cursor:
        cursor.execute(
            """SELECT i.id::text, i.storage_path FROM activity_images i
               WHERE i.owner = %s AND NOT EXISTS (SELECT 1 FROM activities a WHERE a.id = i.activity_id)""", (owner,))
        found = cursor.fetchall()
    _delete(connection, found)
