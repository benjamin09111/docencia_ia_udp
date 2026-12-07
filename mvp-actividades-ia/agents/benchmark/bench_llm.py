"""Llamada instrumentada a OpenRouter para el benchmark: devuelve contenido, tokens, costo real y latencia."""
import json
import os
import time
import urllib.error
import urllib.request

API_URL = "https://openrouter.ai/api/v1/chat/completions"
RETRYABLE = {429, 500, 502, 503, 504}


class ProviderError(RuntimeError):
    """Falla de infraestructura (no del modelo): HTTP, timeout o respuesta vacía."""

    def __init__(self, message: str, retryable: bool = False):
        super().__init__(message)
        self.retryable = retryable


def load_env(path: str) -> None:
    with open(path, encoding="utf-8") as env_file:
        for line in env_file:
            if "=" in line and not line.startswith("#"):
                key, value = line.split("=", 1)
                os.environ.setdefault(key.strip(), value.strip())


def call(messages: list[dict], model: str, temperature: float, max_tokens: int, timeout: float = 240, json_mode: bool = True) -> dict:
    api_key = os.environ["OPENROUTER_API_KEY"]
    payload = {"model": model, "messages": messages, "temperature": temperature, "max_tokens": max_tokens, "usage": {"include": True}}
    if os.environ.get("BENCH_EXTRA"):  # parámetros extra del proveedor (p. ej. apagar el razonamiento)
        extra = json.loads(os.environ["BENCH_EXTRA"])
        payload.update(extra.get(model, extra.get("*", {})))
    if json_mode:
        payload["response_format"] = {"type": "json_object"}
    body = json.dumps(payload).encode("utf-8")
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json", "X-Title": "Aula Actividades IA (benchmark)"}
    last_error = "sin intentos"
    for attempt in range(3):
        started = time.monotonic()
        try:
            request = urllib.request.Request(API_URL, data=body, method="POST", headers=headers)
            with urllib.request.urlopen(request, timeout=timeout) as response:
                data = json.loads(response.read().decode("utf-8"))
            latency = time.monotonic() - started
            choice = data["choices"][0]
            content = choice["message"].get("content") or ""
            usage = data.get("usage") or {}
            details = usage.get("completion_tokens_details") or {}
            return {"content": content, "latency": latency, "finish_reason": choice.get("finish_reason"),
                    "tokens_in": usage.get("prompt_tokens", 0), "tokens_out": usage.get("completion_tokens", 0),
                    "tokens_reasoning": details.get("reasoning_tokens", 0) or 0, "cost": float(usage.get("cost") or 0)}
        except urllib.error.HTTPError as error:
            last_error = f"HTTP {error.code}"
            if error.code not in RETRYABLE:
                raise ProviderError(last_error) from None
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, KeyError, IndexError) as error:
            last_error = type(error).__name__
        time.sleep(3 * (attempt + 1))
    raise ProviderError(last_error, retryable=True)
