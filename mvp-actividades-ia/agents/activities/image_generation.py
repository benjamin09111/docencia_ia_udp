"""Generación de ilustraciones con un modelo de imagen vía OpenRouter (POST /api/v1/images).

La imagen llega como base64 dentro de la respuesta: si no se guarda, se pierde. Por eso quien llama la almacena enseguida.
"""
import base64
import json
import logging
import os
import urllib.error
import urllib.request

from . import llm

API_URL = "https://openrouter.ai/api/v1/images"
# Elegido tras probar 6 modelos en vivo (docs/informe-imagenes.md): sin errores en las pruebas, US$ 0,0075 por imagen.
DEFAULT_MODEL = "black-forest-labs/flux-3-1-image"
logger = logging.getLogger("agents")

STYLE = (
    "Ilustración educativa para un documento universitario impreso. Fondo blanco, estilo plano y limpio, alto contraste, "
    "composición simple y centrada. Si lleva texto, en español, bien escrito y solo el que se pide. Sin marcas, logotipos, "
    "marcas de agua ni personas reales o famosas. Contenido apropiado para una sala de clases.\nPedido del docente: "
)


def models() -> list[str]:
    chosen = [os.environ.get("IMAGE_AGENT_MODEL", "").strip() or DEFAULT_MODEL, os.environ.get("IMAGE_FALLBACK_MODEL", "").strip()]
    return list(dict.fromkeys(model for model in chosen if model))


def request_image(model: str, prompt: str, resolution: str | None = "1K", aspect_ratio: str = "4:3") -> tuple[bytes, float | None]:
    """Una llamada al proveedor. Devuelve los bytes de la imagen y el costo informado (US$)."""
    llm.require_policy()
    api_key = os.environ.get("OPENROUTER_API_KEY", "").strip()
    if not api_key:
        raise llm.LlmError("Falta OPENROUTER_API_KEY en .env.local")
    payload = {"model": model, "prompt": prompt, "n": 1, "aspect_ratio": aspect_ratio}
    if resolution:
        payload["resolution"] = resolution
    quality = os.environ.get("IMAGE_QUALITY", "low").strip()
    if quality:
        payload["quality"] = quality
    call = urllib.request.Request(API_URL, data=json.dumps(payload).encode("utf-8"), method="POST", headers={
        "Authorization": f"Bearer {api_key}", "Content-Type": "application/json", "X-Title": "Aula Actividades IA (MVP)",
    })
    try:
        with urllib.request.urlopen(call, timeout=float(os.environ.get("IMAGE_TIMEOUT_SECONDS", "120"))) as response:
            data = json.loads(response.read().decode("utf-8"))
        content = base64.b64decode(data["data"][0]["b64_json"], validate=True)
    except urllib.error.HTTPError as error:
        raise llm.LlmError(f"OpenRouter HTTP {error.code} con {model}: {error.read()[:200]!r}") from None
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, KeyError, IndexError, TypeError, ValueError) as error:
        raise llm.LlmError(f"Respuesta de imagen no válida de {model}: {type(error).__name__}") from None
    return content, (data.get("usage") or {}).get("cost")


def generate(request: str) -> bytes:
    """Genera la ilustración pedida con el modelo configurado (y el de respaldo, si existe)."""
    for model in models():
        try:
            content, cost = request_image(model, STYLE + request)
            logger.info("generador-imagenes: imagen creada con %s (US$ %s)", model, cost)
            return content
        except llm.LlmError as error:
            logger.warning("generador-imagenes: %s", error)
    from .agent_base import AgentFailed
    raise AgentFailed("generador-imagenes no produjo una imagen")
