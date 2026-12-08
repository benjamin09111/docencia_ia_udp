"""Crea (si faltan) la tabla de imágenes y el bucket privado. Lee .env.local. Se puede repetir sin riesgo.

Uso (desde mvp-actividades-ia): python scripts/setup_storage.py
"""
import json
import os
import sys
from pathlib import Path

import psycopg

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "agents"))
from activities import image_storage  # noqa: E402


def main():
    for line in (ROOT / ".env.local").read_text(encoding="utf-8-sig").splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip())
    migration = (ROOT / "supabase" / "migrations" / "20261208_activity_images.sql").read_text(encoding="utf-8")
    with psycopg.connect(os.environ["DATABASE_URL"]) as connection:
        connection.execute(migration)
    existing = {item["name"]: item for item in json.loads(image_storage.request("GET", "bucket"))}
    if image_storage.BUCKET not in existing:
        body = {"id": image_storage.BUCKET, "name": image_storage.BUCKET, "public": False,
                "file_size_limit": 2 * 1024 * 1024, "allowed_mime_types": ["image/png", "image/jpeg"]}
        image_storage.request("POST", "bucket", json.dumps(body).encode("utf-8"), "application/json")
    elif existing[image_storage.BUCKET]["public"]:
        print("ATENCIÓN: el bucket existe y es PÚBLICO. Cámbialo a privado en Supabase.")
        return 1
    print("Tabla activity_images y bucket privado listos.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
