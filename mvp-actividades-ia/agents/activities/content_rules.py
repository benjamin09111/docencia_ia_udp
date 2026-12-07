"""Reglas deterministas sobre el contenido del entregable (sin llamar al modelo). Si fallan, el agente corrige con este mensaje."""
import ast
import re

from .guards import ValidationError

QUESTION = re.compile(r"^\s*(?:pregunta|ejercicio|problema|item|ítem)\s+\d+", re.IGNORECASE | re.MULTILINE)
INVENTED_LENGTH = re.compile(r"\b\d+\s*(?:páginas|paginas|planas|hojas|palabras|caracteres)\b|\bentre\s+\d+\s+y\s+\d+\s+(?:páginas|paginas|planas|palabras)\b", re.IGNORECASE)
LENGTH_WORDS = re.compile(r"páginas?|paginas?|planas?|hojas?|palabras?|extensi[oó]n|caracteres", re.IGNORECASE)
PYTHON_FENCE = re.compile(r"```(?:python|py)[ \t]*\n(.*?)```", re.DOTALL | re.IGNORECASE)


def section_text(section: dict) -> str:
    """Todo el texto que ve el estudiante en una sección (sin la pauta, que es solo del docente)."""
    examples = [f"{item['entrada']} {item['salida']} {item.get('explicacion', '')}" for item in section.get("ejemplos", [])]
    parts = [part["texto"] for part in section.get("partes", [])]
    return "\n".join([section["titulo"], section["contenido"], *section.get("especificaciones", []), *examples, *parts])


def handout_text(handout: dict) -> str:
    sections = "\n".join(section_text(item) for item in handout["secciones"])
    steps = "\n".join(handout["instrucciones"])
    return "\n".join([handout["presentacion"], sections, steps, handout["entrega"]])


def check_workload(handout: dict, duration_minutes, kind: dict) -> None:
    """Pruebas: la cantidad de ítems a responder debe caber en el tiempo (catálogo: minutosPorPregunta).
    Con puntaje por parte, cada parte es un ítem; si no, se cuentan las preguntas numeradas."""
    pace = kind.get("minutosPorPregunta")
    if not pace or not duration_minutes:
        return
    parts = sum(len(section.get("partes", [])) for section in handout["secciones"])
    count = parts or len(QUESTION.findall(handout_text(handout)))
    allowed = max(1, duration_minutes // pace)
    if count > allowed:
        raise ValidationError(f"hay {count} ítems para responder en {duration_minutes} minutos y el máximo realista es {allowed} "
                              f"(uno cada {pace} minutos). Reduce la cantidad o simplifica las preguntas")


def check_invented_length(handout: dict, description: str) -> None:
    """No se imponen extensiones (páginas, palabras) que el docente no pidió."""
    if LENGTH_WORDS.search(description or ""):
        return
    match = INVENTED_LENGTH.search(handout_text(handout))
    if match:
        raise ValidationError(f"no impongas extensiones que el docente no pidió (encontré «{match.group(0)}»). "
                              "Describe qué debe contener la entrega sin fijar páginas ni palabras")


def check_code_syntax(handout: dict) -> None:
    """El código Python del enunciado y de la pauta debe ser sintácticamente válido (no se ejecuta)."""
    for section in handout["secciones"]:
        for block in PYTHON_FENCE.findall(f"{section['contenido']}\n{section.get('pauta', '')}"):
            try:
                ast.parse(block)
            except SyntaxError as error:
                if "expected an indented block" in str(error):
                    continue  # esqueleto con el cuerpo solo comentado («# Su implementación va aquí»)
                raise ValidationError(f"el código Python de «{section['titulo']}» tiene un error de sintaxis (línea {error.lineno}): corrígelo") from None
