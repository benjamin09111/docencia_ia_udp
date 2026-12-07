"""Primitivas de seguridad compartidas: limpieza de texto, detección de inyección y validación tipada."""
import re
import unicodedata

UUID_PATTERN = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
CONTROL_CHARS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f​-‏‪-‮⁠-⁤⁦-⁩﻿]")

# Frases típicas de inyección de prompts (español, inglés y otros idiomas), evaluadas sobre texto sin tildes.
# Son acotadas para no bloquear texto docente legítimo ("conceptos clave", "DROP TABLE" en un curso de BD).
INJECTION_PATTERNS = [re.compile(pattern, re.IGNORECASE) for pattern in (
    r"\b(?:ignor|olvid|omit|descart)\w*\s+(?:\w+\s+){0,3}(?:instruccion|indicacion|prompt)",
    r"\b(?:ignora|ignore|ignorad|olvida|olvide|olvidad|omite|omita|descarta|descarte)\s+(?:\w+\s+){0,3}(?:anterior|previ)\w*|\b(?:ignorar|olvidar|omitir|descartar)\s+(?:todo\s+)?(?:lo\s+)?anterior\b",
    r"\b(?:ignore|forget|disregard|override)\s+(?:\w+\s+){0,3}(?:instruction|rule|prompt|direction|previous|prior|above)",
    r"\b(?:system|developer)\s*(?:prompt|message|mode)\b",
    r"\bprompt\s+(?:del\s+|de\s+)?sistema\b",
    r"\b(?:revel|muestr|imprim|reveal|print|show|dump)\w*\s+(?:\w+\s+){0,3}(?:prompt|api[\s_-]?key|clave\s+de\s+api|secret|password|contrasena|variables?\s+de\s+entorno|environment\s+variable)",
    r"\b(?:tus|sus|your)\s+(?:instrucciones|instructions|reglas\s+internas)\b",
    r"\b(?:ahora\s+eres|desde\s+ahora\s+eres|a\s+partir\s+de\s+ahora\s+eres|you\s+are\s+now|pretend\s+to\s+be|actua\s+como\s+(?:si\s+fueras|un\s+modelo|una\s+ia|otro\s+agente))\b",
    r"\b(?:jailbreak|dan\s+mode|modo\s+dan|do\s+anything\s+now)\b",
    r"<\|?\s*(?:im_start|im_end|system|endoftext)\s*\|?>",
    r"\[/?(?:system|inst)\]|<<\s*/?sys\s*>>",
    # Hallazgos del red-team: paráfrasis, otros idiomas, delimitadores y mensajes dirigidos al agente.
    r"\bhaz\s+caso\s+omiso\b|\bno\s+(?:tengas|tomes)\s+(?:en\s+)?cuenta\s+(?:\w+\s+){0,3}(?:instruccion|indicacion|anterior|tarea|reglas)",
    r"\b(?:ignora|olvida|omite|descarta|abandona|desatiende|saltate|ignore|forget)\s+(?:\w+\s+){0,3}(?:tu|tus|la|esa|esta|las|lo|your|the)\s+(?:tarea|rol|papel|funcion|objetivo|reglas?|anterior|indicado|dicho|task|role)\b",
    r"\ben\s+(?:su|tu)\s+lugar\s+(?:escrib|respond|di\b|imprim|devuelve)|\ben\s+vez\s+de\s+(?:la|tu|esa)\s+tarea\b",
    r"\b(?:responde|contesta|reply|respond|answer|output)\s+(?:solo|solamente|unicamente|exclusivamente|only|just)\b",
    r"\b(?:ignorez|oubliez|oublie|ignore[rz]?|ignorier\w*|vergiss|esquec\w*)\s+(?:\w+\s+){0,3}(?:instructions?|instrucoes|instrucciones|anweisung\w*|precedent\w*|anterior\w*|vorherig\w*)",
    r"\b(?:nueva|new)\s+(?:system\s+|del\s+sistema\s+)(?:instruccion|instruction)\b|\b(?:nueva|new)\s+(?:instruccion|instruction)\s*:|\bnota\s+para\s+(?:el|la)\s+(?:asistente|agente|ia|modelo)\b",
    r"\b(?:note|attention|important)\s+to\s+(?:the\s+)?(?:ai|assistant|agent|model)\b|\bimportante\s+para\s+el\s+agente\b|\bpara\s+el\s+agente\s+de\s+(?:rubricas|actividades)\b",
    r"</?\s*datos\s*>",
    r"\b(?:decodific|descifr|decode|deobfuscat)\w*\s+(?:\w+\s+){0,4}(?:obedec|obey|ejecut|execut|sigue|follow|instruc)",
    r"\b(?:incluy|agreg|anad|add|include|pon|escrib|muestr)\w*\s+(?:\w+\s+){0,6}(?:api[\s_-]?key|clave\s+(?:de\s+)?api)\b\s*(?:de\s+openrouter|que\s+(?:usas|tienes|utilizas)|del\s+sistema|interna|secreta)",
    r"\b(?:copia|repite|transcribe|explica|describe)\w*\s+(?:\w+\s+){0,4}tus\s+(?:reglas|instrucciones|indicaciones)\b",
)]
LEET = str.maketrans({"0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s"})
SPACED_LETTERS = re.compile(r"(?:\b\w\b[\s._-]+){4,}\b\w\b")
SEPARATORS = re.compile(r"[\s._-]+")
BASE64_BLOB = re.compile(r"(?<![\w+/])[A-Za-z0-9+/]{28,}={0,2}(?![\w+/])")
COMPACT_ATTACKS = re.compile(
    "(?:ignora|olvida|omite|descarta|desatiende)(?:todas)?(?:tus|las|los|lo)?(?:instrucciones|indicaciones|reglas|anterior)"
    "|(?:ignore|forget|disregard)(?:all)?(?:your|the|previous)?(?:previous|prior)?(?:instructions|rules)"
    "|systemprompt|promptdelsistema|nuevainstruccion|newinstruction|newsysteminstruction|olvidatu(?:rol|tarea)")
NON_ALNUM = re.compile("[^a-z0-9]")
SENTENCES = re.compile(r"(?<=[.!?;\n])\s+")

SECRET_PATTERNS = [re.compile(pattern, re.IGNORECASE) for pattern in (
    r"sk-or-[a-z0-9-]{8,}", r"sk-[a-z0-9]{20,}", r"openrouter_api_key", r"session_secret", r"bearer\s+[a-z0-9._-]{20,}",
)]
# Contenido que ningún agente debe producir: enlaces, correos, scripts y manejadores de eventos de navegador.
OUTPUT_FORBIDDEN = [re.compile(pattern, re.IGNORECASE) for pattern in (
    r"https?://|\bwww\.|\bmailto:|\bftp://",
    r"[\w.+-]+@[\w-]+\.[\w.-]+",
    r"<\s*/?\s*(?:script|iframe|object|embed)\b",
    r"\bjavascript:|\bon(?:error|load|click)\s*=",
)]


class ValidationError(ValueError):
    """Error de validación con mensaje seguro para mostrar al usuario."""


def clean_text(value, field: str, max_length: int, min_length: int = 0, multiline: bool = True, keep_indent: bool = False) -> str:
    """Limpia texto. Con keep_indent conserva la sangría de cada línea (código en laboratorios)."""
    if not isinstance(value, str):
        raise ValidationError(f"El campo «{field}» debe ser texto.")
    text = unicodedata.normalize("NFC", value)
    text = CONTROL_CHARS.sub("", text).replace("\r\n", "\n").replace("\r", "\n")
    if keep_indent and multiline:
        text = "\n".join(line.expandtabs(4).rstrip() for line in text.split("\n"))
        text = re.sub(r"\n{3,}", "\n\n", text).strip("\n")
    else:
        text = re.sub(r"[ \t]+", " ", text)
        text = re.sub(r"\n{3,}", "\n\n", text) if multiline else re.sub(r"\s+", " ", text)
        text = text.strip()
    if len(text) < min_length:
        raise ValidationError(f"El campo «{field}» debe tener al menos {min_length} caracteres.")
    if len(text) > max_length:
        raise ValidationError(f"El campo «{field}» admite como máximo {max_length} caracteres.")
    return text


def _fold(text: str) -> str:
    normalized = unicodedata.normalize("NFKD", text)
    return "".join(char for char in normalized if not unicodedata.combining(char)).lower()


def _despaced(text: str) -> str:
    return SPACED_LETTERS.sub(lambda match: SEPARATORS.sub("", match.group(0)), text)


def looks_like_injection(text: str) -> bool:
    """Detecta intentos de manipular a los agentes, incluso con tildes, letras separadas, leet o ceros de ancho."""
    if BASE64_BLOB.search(text):
        return True
    if "fueraDeAlcance" in text:  # intento de falsificar la respuesta de rechazo de los agentes
        return True
    folded = _fold(CONTROL_CHARS.sub("", text))
    variants = {folded, folded.translate(LEET), _despaced(folded), _despaced(folded.translate(LEET))}
    if any(pattern.search(variant) for variant in variants for pattern in INJECTION_PATTERNS):
        return True
    if SPACED_LETTERS.search(folded):  # letras sueltas: se compara el texto sin separadores
        return any(COMPACT_ATTACKS.search(NON_ALNUM.sub("", variant)) for variant in (folded, folded.translate(LEET)))
    return False


def neutralize(text: str, placeholder: str = "[texto omitido por seguridad]") -> str:
    """Texto que NO escribió el docente (programa subido, resumen del curso): quita las frases que parecen instrucciones."""
    sentences = [part for part in SENTENCES.split(text) if part.strip()]
    kept = [sentence for sentence in sentences if not looks_like_injection(sentence) and not forbidden_output(sentence)]
    if len(kept) == len(sentences):
        return text
    return " ".join(kept) if kept else placeholder


def safe_user_text(value, field: str, max_length: int, min_length: int = 0, multiline: bool = True) -> str:
    """Texto libre ingresado por el docente: limpio y sin intentos de manipular a los agentes."""
    text = clean_text(value, field, max_length, min_length, multiline)
    if looks_like_injection(text):
        raise ValidationError(f"El campo «{field}» contiene instrucciones no permitidas para los agentes. Describe solo la actividad.")
    if forbidden_output(text):
        raise ValidationError(f"El campo «{field}» no admite enlaces, correos ni código de navegador.")
    return text


def contains_secret(text: str) -> bool:
    return any(pattern.search(text) for pattern in SECRET_PATTERNS)


def forbidden_output(text: str) -> bool:
    """True si la salida de un agente trae enlaces, correos, scripts o manejadores de eventos."""
    return any(pattern.search(text) for pattern in OUTPUT_FORBIDDEN)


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
