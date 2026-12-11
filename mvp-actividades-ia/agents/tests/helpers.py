"""Utilidades de prueba: fixture temporal en Supabase, LLM simulado y solicitudes válidas."""
import atexit
import json
import os
import sys
import uuid
from datetime import datetime, timedelta
from pathlib import Path
import unittest
from unittest import mock
import psycopg
from psycopg.types.json import Jsonb

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

COURSE_ID = str(uuid.uuid4())
# Dueño exclusivo de las pruebas: no es una cuenta de acceso, así no tocan los datos de ningún docente.
OWNER = "pruebas.sandbox"
CONTENTS = ["Introducción a metodologías ágiles", "Scrum: roles, eventos y artefactos", "Kanban y flujo continuo"]
TEST_ENV = {"OPENROUTER_API_KEY": "test-key-no-real", "ACTIVITY_AGENT_MODEL": "modelo/actividades",
            "RUBRIC_AGENT_MODEL": "modelo/rubricas", "FALLBACK_AGENT_MODEL": "modelo/respaldo",
            "GENDER_REVIEW": "0"}


def remove_test_data(database_url: str) -> None:
    """Borra el curso sandbox (y en cascada sus actividades) y el contador diario de las pruebas."""
    with psycopg.connect(database_url) as connection:
        connection.execute("DELETE FROM courses WHERE owner = %s", (OWNER,))
        connection.execute("DELETE FROM ai_usage WHERE owner = %s", (OWNER,))
        connection.execute("DELETE FROM activity_images WHERE owner = %s", (OWNER,))
        connection.execute("DELETE FROM teacher_style WHERE owner = %s", (OWNER,))
        connection.execute("DELETE FROM teacher_logos WHERE owner = %s", (OWNER,))
        connection.execute("DELETE FROM teacher_settings WHERE owner = %s", (OWNER,))


_cleanup_registered = False


def temp_database(description="Curso sandbox de pruebas.") -> str:
    """Crea/reemplaza el curso sandbox en el Supabase configurado."""
    database_url = os.environ.get("DATABASE_URL", "").strip()
    if not database_url:
        raise unittest.SkipTest("Configura DATABASE_URL y aplica la migración para ejecutar pruebas de integración.")
    global _cleanup_registered
    if not _cleanup_registered:
        atexit.register(remove_test_data, database_url)
        _cleanup_registered = True
    remove_test_data(database_url)
    with psycopg.connect(database_url) as connection:
        connection.execute(
            """INSERT INTO courses (id, owner, name, code, description, source_name, contents)
               VALUES (%s, %s, %s, %s, %s, %s, %s)""",
            (COURSE_ID, OWNER, "Gestión de Proyectos de Software", "CIT0000", description,
             "test-programa.pdf", Jsonb(CONTENTS)),
        )
    return database_url


FUTURE_DUE_DATE = (datetime.now() + timedelta(days=7)).strftime("%Y-%m-%dT23:59")
DURATION_TYPES = {"prueba_solemne", "examen", "laboratorio_practico", "recreativa"}
QUESTION_TYPES = {"prueba_solemne", "examen", "tarea", "laboratorio_practico"}


def valid_request(**overrides) -> dict:
    """Solicitud válida. Según el tipo pide duración (Prueba, Laboratorio, Recreativa) o fecha límite (Tarea, Investigación)."""
    kind = str(overrides.get("activityTypeId", "tarea"))
    timed = kind in DURATION_TYPES
    request = {
        "courseId": COURSE_ID,
        "contentIndex": 1,
        "activityDescription": "Los estudiantes deben comparar los roles de Scrum en un caso de una startup.",
        "activityTypeId": "tarea",
        "modality": "Grupal",
        "durationMinutes": 45 if timed else None,
        "dueDate": None if timed else FUTURE_DUE_DATE,
        "rubric": {"scale": "nota", "totalPoints": 30, "passPercent": 60, "criteriaCount": 3, "levelCount": 3, "guidance": "", "discounts": []},
        **({"examQuestionCount": 3} if kind in QUESTION_TYPES else {}),
    }
    request.update(overrides)
    return request


GUIDE_MARKER = "Preparar tarjetas impresas antes de la clase"
CONSIDERATION_MARKER = "No se permite el uso de IA generativa"


def activity_json(minutes=(10, 25, 10), guide=False, considerations=None, key=None) -> str:
    """Respuesta simulada del Agente de Actividades. guide=True incluye la guía docente (Recreativa);
    las consideraciones van por defecto solo cuando no hay guía (Tarea)."""
    considerations = (not guide) if considerations is None else considerations
    key = (not guide and considerations) if key is None else key  # Tarea y Laboratorio llevan pauta; Recreativa e Investigación no
    return json.dumps({
        "titulo": "Juego de roles: el equipo Scrum de una startup",
        "objetivo": "Distinguir las responsabilidades de cada rol de Scrum en una situación realista.",
        "entregable": {
            "presentacion": "En esta actividad asumirán un rol de Scrum para resolver un conflicto real de priorización.",
            "secciones": [{"titulo": "Caso", "contenido": "Una startup debe lanzar su app en dos semanas y el backlog creció.",
                           **({"pauta": "Priorizar por valor de negocio y riesgo."} if key else {})},
                          {"titulo": "Roles", "contenido": "Product Owner, Scrum Master, Desarrollador, Cliente.",
                           **({"pauta": "Cada rol cumple una responsabilidad distinta."} if key else {})},
                          {"titulo": "Cierre", "contenido": "Acuerden y justifiquen la priorización final del backlog.",
                           **({"pauta": "La priorización final debe justificarse con el valor entregado."} if key else {})}],
            "instrucciones": ["Lean el caso.", "Discutan desde su rol.", "Acuerden la priorización del backlog."],
            "entrega": "Un acta breve con las decisiones de priorización del equipo.",
            "consideraciones": [CONSIDERATION_MARKER, "Citar las fuentes en formato APA."] if considerations else [],
        },
        "guiaDocente": {
            "preparacion": [GUIDE_MARKER],
            "pasos": [{"titulo": f"Momento {index}", "descripcion": "El docente conduce este momento de la clase.", "minutos": value}
                      for index, value in enumerate(minutes, start=1)],
            "cierre": "Guiar una reflexión sobre lo aprendido desde cada rol.",
        } if guide else None,
    }, ensure_ascii=False)


DEFAULT_LEVELS = [{"nombre": "Logrado", "porcentaje": 100}, {"nombre": "En desarrollo", "porcentaje": 60},
                  {"nombre": "No logrado", "porcentaje": 0}]


def exam_json(points=(10, 10, 10), solutions=True) -> str:
    """Respuesta simulada para una prueba: una parte con puntaje por pregunta y su pauta de corrección."""
    return json.dumps({
        "titulo": "Solemne 1: roles y eventos de Scrum",
        "objetivo": "Aplicar los roles y eventos de Scrum a situaciones de una startup.",
        "entregable": {
            "presentacion": "Responda cada pregunta justificando con claridad sus decisiones.",
            "secciones": [{"titulo": f"Tema {index}", "contenido": f"Una startup enfrenta la situación {index} con su backlog.",
                           "partes": [{"texto": f"Explique qué decisión tomaría el Product Owner en la situación {index}.", "puntos": value}],
                           **({"pauta": f"El Product Owner prioriza el backlog según el valor de negocio de la situación {index}."} if solutions else {})}
                          for index, value in enumerate(points, start=1)],
            "instrucciones": ["Se permite una hoja de apuntes."],
            "entrega": "Respuestas escritas justificadas.",
            "consideraciones": [],
        },
        "guiaDocente": None,
    }, ensure_ascii=False)


APPROVED = json.dumps({"aprobado": True, "problemas": []})
NAMES = ["uno", "dos", "tres", "cuatro", "cinco", "seis"]
DESCRIPTORS = {
    "N1": "Presenta completo el criterio {name} con todos sus elementos justificados y verificados en el trabajo.",
    "N2": "Presenta el criterio {name} con un error menor: omite la justificación de uno de sus elementos.",
    "N3": "Cubre solo una parte del criterio {name} y confunde conceptos centrales sin corregirlos.",
    "N4": "No entrega evidencia del criterio {name} en el trabajo presentado.",
    "N5": "Menciona el criterio {name} sin desarrollarlo ni aplicarlo al caso planteado en la actividad.",
    "N6": "Contradice los datos entregados al abordar el criterio {name}, llegando a conclusiones incorrectas.",
}


def rubric_json(points=(10, 10, 10), level_ids=("N1", "N2", "N3"), levels=None) -> str:
    return json.dumps({"niveles": DEFAULT_LEVELS if levels is None else levels, "criterios": [
        {"nombre": f"Criterio {NAMES[index - 1]}", "descripcion": "Evalúa un aspecto observable.", "puntaje": value,
         "descriptores": {level_id: DESCRIPTORS[level_id].format(name=NAMES[index - 1]) for level_id in level_ids}}
        for index, value in enumerate(points, start=1)]}, ensure_ascii=False)


class FakeLlm:
    """Reemplaza llm.complete devolviendo respuestas en orden y registrando cada llamada."""

    def __init__(self, *responses):
        self.responses = list(responses)
        self.calls = []

    def __call__(self, messages, model, temperature, max_tokens):
        self.calls.append({"messages": messages, "model": model})
        response = self.responses.pop(0)
        if isinstance(response, Exception):
            raise response
        return response


def patched(fake: FakeLlm):
    return mock.patch("activities.llm.complete", fake), mock.patch.dict(os.environ, TEST_ENV)
