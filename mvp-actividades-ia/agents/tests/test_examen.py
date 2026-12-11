"""Examen: igual que una prueba, pero su título siempre es «Examen de <curso>». Todo se descarga en PDF y Word."""
import base64
import io
import json
import unittest
import uuid

import psycopg
from docx import Document
from psycopg.types.json import Jsonb
from pypdf import PdfReader

from tests.helpers import (APPROVED, COURSE_ID, OWNER, FakeLlm, activity_json, exam_json, patched, rubric_json,
                           temp_database, valid_request)
from tests.test_import import docx, transcription
from activity_flow import execute

TITLE = "Examen de Gestión de Proyectos de Software"


class ExamTest(unittest.TestCase):
    def setUp(self):
        self.database = temp_database()

    def ok(self, command, fake=None, **payload):
        llm_patch, env_patch = patched(fake or FakeLlm())
        with llm_patch, env_patch:
            result = execute(self.database, json.dumps({"command": command, "owner": OWNER, **payload}))
        self.assertTrue(result["ok"], result)
        return result["data"]

    def create(self):
        return self.ok("generate", FakeLlm(exam_json(), APPROVED, rubric_json()),
                       request=valid_request(activityTypeId="examen"))

    def text(self, activity_id, which, file_format) -> str:
        data = base64.b64decode(self.ok("export-pdf", activityId=activity_id, doc=which, format=file_format)["pdf"])
        if file_format == "pdf":
            return " ".join(page.extract_text() for page in PdfReader(io.BytesIO(data)).pages)
        document = Document(io.BytesIO(data))
        cells = [cell.text for table in document.tables for row in table.rows for cell in row.cells]
        return " ".join([paragraph.text for paragraph in document.paragraphs] + cells)

    def test_the_title_comes_from_the_course_and_it_looks_like_an_exam(self):
        activity = self.create()
        self.assertEqual(activity["title"], TITLE)
        self.assertEqual(activity["document"]["actividad"]["tipo"], {"id": "examen", "nombre": "Examen"})
        self.assertTrue(all(section["partes"] and section["pauta"] for section in activity["document"]["entregable"]["secciones"]))
        for file_format in ("pdf", "docx"):
            handout = " ".join(self.text(activity["id"], "entregable", file_format).split())
            self.assertIn(TITLE, handout, file_format)
            self.assertIn("Rut", handout, file_format)
            self.assertIn("ARTÍCULO 50", handout, file_format)
            for which in ("rubrica", "pauta"):
                self.assertIn(TITLE.split()[-1], self.text(activity["id"], which, file_format), (which, file_format))

    def test_a_copy_in_another_course_takes_that_course_name(self):
        source, other = self.create(), str(uuid.uuid4())
        with psycopg.connect(self.database) as connection:
            connection.execute("""INSERT INTO courses (id, owner, name, code, description, source_name, contents)
                                  VALUES (%s, %s, 'Redes de Datos', 'CIT1', 'Redes', 'x.pdf', %s)""",
                               (other, OWNER, Jsonb(["Capa de red"])))
        copy = self.ok("reuse", activityId=source["id"], mode="copia", courseId=other, contentIndex=0, durationMinutes=45)
        self.assertEqual(copy["title"], "Examen de Redes de Datos (copia)")

    def test_an_imported_file_also_gets_the_exam_title(self):
        imported = self.ok("import-activity", FakeLlm(transcription(), rubric_json(points=(10, 20, 10))), courseId=COURSE_ID,
                           contentIndex=1, activityTypeId="examen", modality="Individual", durationMinutes=60, dueDate=None,
                           totalPoints=40, passPercent=60, filename="x.docx", data=base64.b64encode(docx()).decode())
        self.assertEqual(imported["title"], TITLE)

    def test_other_types_keep_the_proposed_title_and_also_download_in_word(self):
        task = self.ok("generate", FakeLlm(activity_json(), rubric_json()), request=valid_request())
        self.assertEqual(task["title"], "Juego de roles: el equipo Scrum de una startup")
        for which in ("entregable", "rubrica", "pauta"):
            self.assertTrue(self.text(task["id"], which, "docx"), which)


if __name__ == "__main__":
    unittest.main()
