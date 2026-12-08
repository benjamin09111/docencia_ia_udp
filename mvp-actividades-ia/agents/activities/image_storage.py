"""Archivos en Supabase Storage (bucket privado) mediante su API REST. La clave secreta nunca sale del servidor.

Es la única pieza que conoce al proveedor: para cambiar de almacén basta con reemplazar estas tres funciones.
"""
import json
import os
import urllib.error
import urllib.parse
import urllib.request

BUCKET = "activity-images"


class StorageError(RuntimeError):
    pass


def request(method: str, path: str, data: bytes | None = None, content_type: str | None = None) -> bytes:
    url = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
    key = os.environ.get("SUPABASE_SECRET_KEY", "").strip()
    if not url.startswith("https://") or not key:
        raise StorageError("Falta configurar SUPABASE_URL y SUPABASE_SECRET_KEY.")
    headers = {"apikey": key, "Authorization": f"Bearer {key}"}
    if content_type:
        headers["Content-Type"] = content_type
    call = urllib.request.Request(f"{url}/storage/v1/{path}", data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(call, timeout=30) as response:
            return response.read()
    except urllib.error.HTTPError as error:
        raise StorageError(f"Storage respondió {error.code}: {error.read()[:200]!r}") from None
    except (urllib.error.URLError, TimeoutError) as error:
        raise StorageError(f"No se pudo conectar con Storage: {error}") from None


def upload(path: str, content: bytes, content_type: str) -> None:
    request("POST", f"object/{BUCKET}/{urllib.parse.quote(path)}", content, content_type)


def download(path: str) -> bytes:
    return request("GET", f"object/{BUCKET}/{urllib.parse.quote(path)}")


def remove(paths: list[str]) -> None:
    """Borra con la API (un borrado por SQL dejaría el archivo huérfano). Máximo 1000 por llamada."""
    for start in range(0, len(paths), 1000):
        body = json.dumps({"prefixes": paths[start:start + 1000]}).encode("utf-8")
        request("DELETE", f"object/{BUCKET}", body, "application/json")
