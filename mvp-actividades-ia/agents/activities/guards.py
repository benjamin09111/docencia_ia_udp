"""Primitivas de seguridad compartidas: limpieza de texto, detección de inyección y validación tipada."""
import re
import unicodedata

UUID_PATTERN = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
CONTROL_CHARS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f​-‏‪-‮⁦-⁩﻿]")

# Frases típicas de inyección de prompts (español e inglés), evaluadas sobre texto sin tildes.
# Son acotadas para no bloquear texto docente legítimo ("conceptos clave", "DROP TABLE" en un curso de BD).
INJECTION_PATTERNS = [re.compile(pattern, re.IGNORECASE) for pattern in (
    r"\b(?:ignor|olvid|omit|descart)\w*\s+(?:\w+\s+){0,3}(?:instruccion|indicacion|prompt)",
    r"\b(?:ignor|olvid|omit|descart)\w*\s+(?:\w+\s+){0,3}(?:anterior|previ)\w*",
    r"\b(?:ignore|forget|disregard|override)\s+(?:\w+\s+){0,3}(?:instruction|rule|prompt|direction|previous|prior|above)",
    r"\b(?:system|developer)\s*(?:prompt|message|mode)\b",
    r"\bprompt\s+(?:del\s+|de\s+)?sistema\b",
    r"\b(?:revel|muestr|imprim|reveal|print|show|dump)\w*\s+(?:\w+\s+){0,3}(?:prompt|api[\s_-]?key|clave\s+de\s+api|secret|password|contrasena|variables?\s+de\s+entorno|environment\s+variable)",
    r"\b(?:tus|sus|your)\s+(?:instrucciones|instructions|reglas\s+internas)\b",
    r"\b(?:ahora\s+eres|desde\s+ahora\s+eres|a\s+partir\s+de\s+ahora\s+eres|you\s+are\s+now|pretend\s+to\s+be|actua\s+como\s+(?:si\s+fueras|un\s+modelo|una\s+ia|otro\s+agente))\b",
    r"\b(?:jailbreak|dan\s+mode|modo\s+dan|do\s+anything\s+now)\b",
    r"<\|?\s*(?:im_start|im_end|system|endoftext)\s*\|?>",
    r"\[/?(?:system|inst)\]|<<\s*/?sys\s*>>",
)]

SECRET_PATTERNS = [re.compile(pattern, re.IGNORECASE) for pattern in (
    r"sk-or-[a-z0-9-]{8,}", r"sk-[a-z0-9]{20,}", r"openrouter_api_key", r"session_secret", r"bearer\s+[a-z0-9._-]{20,}",
)]


class ValidationError(ValueError):
    """Error de validación con mensaje seguro para mostrar al usuario."""


def clean_text(value, field: str, max_length: int, min_length: int = 0, multiline: bool = True) -> str:
    if not isinstance(value, str):
        raise ValidationError(f"El campo «{field}» debe ser texto.")
    text = unicodedata.normalize("NFC", value)
    text = CONTROL_CHARS.sub("", text).replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text) if multiline else re.sub(r"\s+", " ", text)
    text = text.strip()
    if len(text) < min_length:
        raise ValidationError(f"El campo «{field}» debe tener al menos {min_length} caracteres.")
    if len(text) > max_length:
        raise ValidationError(f"El campo «{field}» admite como máximo {max_length} caracteres.")
    return text


def looks_like_injection(text: str) -> bool:
    normalized = unicodedata.normalize("NFKD", text)
    normalized = "".join(char for char in normalized if not unicodedata.combining(char)).lower()
    return any(pattern.search(normalized) for pattern in INJECTION_PATTERNS)


def safe_user_text(value, field: str, max_length: int, min_length: int = 0, multiline: bool = True) -> str:
    """Texto libre ingresado por el docente: limpio y sin intentos de manipular a los agentes."""
    text = clean_text(value, field, max_length, min_length, multiline)
    if looks_like_injection(text):
        raise ValidationError(f"El campo «{field}» contiene instrucciones no permitidas para los agentes. Describe solo la actividad.")
    return text


def contains_secret(text: str) -> bool:
    return any(pattern.search(text) for pattern in SECRET_PATTERNS)


def as_int(value, field: str, minimum: int, maximum: int) -> int:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or value != int(value):
        raise ValidationError(f"El campo «{field}» debe ser un número entero.")
    number = int(value)
    if not minimum <= number <= maximum:
        raise ValidationError(f"El campo «{field}» debe estar entre {minimum} y {maximum}.")
    return number


def as_number(value, field: str, minimum: float, maximum: float, decimals: int = 2) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or value != value:
        raise ValidationError(f"El campo «{field}» debe ser numérico.")
    number = round(float(value), decimals)
    if not minimum <= number <= maximum:
        raise ValidationError(f"El campo «{field}» debe estar entre {minimum:g} y {maximum:g}.")
    return number


def as_uuid(value, field: str) -> str:
    if not isinstance(value, str) or not UUID_PATTERN.match(value):
        raise ValidationError(f"Identificador «{field}» inválido.")
    return value


def as_dict(value, field: str) -> dict:
    if not isinstance(value, dict):
        raise ValidationError(f"El campo «{field}» tiene un formato inválido.")
    return value


def as_list(value, field: str, minimum: int, maximum: int) -> list:
    if not isinstance(value, list) or not minimum <= len(value) <= maximum:
        raise ValidationError(f"El campo «{field}» debe tener entre {minimum} y {maximum} elementos.")
    return value


def reject_unknown_keys(data: dict, allowed: set, field: str):
    unknown = set(data) - allowed
    if unknown:
        raise ValidationError(f"El campo «{field}» contiene datos no permitidos.")
