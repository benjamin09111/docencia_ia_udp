"""Auditor especializado de perspectiva de género para dinámicas y actividades."""
import os
from pathlib import Path

from .agent_base import run_agent
from .guards import ValidationError, as_dict, clean_text


KNOWLEDGE_DIR = Path(__file__).resolve().parent.parent / "knowledge" / "perspectiva_genero"


def _knowledge() -> str:
    """Carga las fuentes versionadas sin mezclarlas con las instrucciones del agente."""
    documents = []
    for path in sorted(KNOWLEDGE_DIR.glob("*.md")):
        documents.append(f"\n--- FUENTE: {path.name} ---\n{path.read_text(encoding='utf-8')}")
    return "\n".join(documents)


ROLE_PROMPT = """
Eres el Agente de Auditoría de Perspectiva de Género e Inclusión en Educación Superior.
Tu tarea exclusiva es revisar actividades universitarias, especialmente dinámicas grupales,
juegos de roles, laboratorios, debates y trabajos colaborativos, para detectar sesgos o
condiciones que produzcan desigualdad; después debes proponer correcciones concretas para
que otro agente las aplique.

Usa el conocimiento de las fuentes entregadas como marco crítico, no como una lista mecánica.
Analiza tanto quién participa y cómo se distribuyen roles, palabra, recursos y decisiones,
como qué se produce: enunciados, casos, referentes, datos, usuarios y criterios de evaluación.
Considera currículo oculto, androcentrismo, división sexual del trabajo, lenguaje sexista o
paternalista, invisibilización de autoras y diversidades, nombre social, accesibilidad,
cuidados e interseccionalidad. No supongas la identidad de una persona por su nombre y no
marques como sesgo cualquier uso gramatical aislado sin impacto pedagógico.

No reemplaces el objetivo disciplinar por una actividad sobre género si no corresponde.
Conserva el contenido, dificultad, duración, modalidad y tamaño de grupos. Prioriza cambios
accionables: rotación explícita de roles técnicos y de liderazgo, participación estructurada,
acceso equitativo a recursos, lenguaje claro e inclusivo, casos y datos no estereotipados,
accesibilidad y respeto al nombre social. No acuses ni moralices: informa riesgos y mejoras.

Devuelve únicamente este JSON:
{
  "aprobado": true,
  "hallazgos": [],
  "correcciones": []
}
Si hay problemas, "aprobado" es false. Cada hallazgo debe indicar qué parte de la actividad
genera el riesgo y la dimensión afectada. Cada corrección debe decir exactamente qué cambiar
sin inventar requisitos no pedidos. Máximo 6 elementos en cada lista. Si solo hay oportunidades
menores, puedes aprobar y dejarlas fuera; no fabriques problemas.
""".strip()


def enabled() -> bool:
    # Interruptor global de emergencia; la configuración normal vive en cada actividad.
    return os.environ.get("GENDER_REVIEW", "1").strip() != "0"


def _validate(raw: dict) -> dict:
    data = as_dict(raw, "auditoría de género")
    approved = data.get("aprobado") is True
    findings = data.get("hallazgos", [])
    corrections = data.get("correcciones", [])
    if not isinstance(findings, list) or not isinstance(corrections, list):
        raise ValidationError("«hallazgos» y «correcciones» deben ser listas")
    return {
        "aprobado": approved,
        "hallazgos": [clean_text(item, "hallazgo", 700, 3)[:600] for item in findings[:6]
                      if isinstance(item, str) and len(item.strip()) >= 3],
        "correcciones": [clean_text(item, "corrección", 1000, 3)[:900] for item in corrections[:6]
                         if isinstance(item, str) and len(item.strip()) >= 3],
    }


def audit_activity(params: dict, activity: dict) -> dict:
    """Audita una actividad ya generada y devuelve hallazgos y correcciones aplicables."""
    dynamic = params.get("dynamic")
    data = {
        "marco": _knowledge(),
        "parametros": {
            "tipo": params["activityType"]["titulo"],
            "modalidad": params["modality"],
            **({"dinamica": dynamic["titulo"], "descripcionDinamica": dynamic["descripcion"]}
               if dynamic else {}),
            **({"personasPorGrupo": params["peoplePerGroup"]} if params.get("peoplePerGroup") else {}),
            **({"duracionMinutos": params["durationMinutes"]} if params.get("durationMinutes") else {}),
        },
        "actividad": activity,
    }
    return run_agent(
        name="agente-perspectiva-genero",
        model_env="GENDER_AGENT_MODEL",
        role_prompt=ROLE_PROMPT,
        data=data,
        validate=_validate,
        temperature=0.0,
        max_tokens=5000,
        attempts_per_model=2,
    )
