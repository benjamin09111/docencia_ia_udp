"""Logo de PDF y Word: el de la UDP por defecto; el propio sale en todos los documentos y acompaña a la actividad."""
import base64
import io
import json
import unittest
from unittest import mock

from docx import Document
from PIL import Image
from pypdf import PdfReader

from tests.helpers import (APPROVED, COURSE_ID, OWNER, FakeLlm, exam_json, patched, rubric_json, temp_database,
                           valid_request)
from activities.pdf_base import LOGO_HEIGHT, LOGO_WIDTH, logo_box
from activity_flow import execute

SIZE = (200, 150)


def png(size=SIZE) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, (30, 60, 90)).save(buffer, "PNG")
    return buffer.getvalue()


class LogoTest(unittest.TestCase):
    def setUp(self):
        self.database = temp_database()
        self.files = {}
        storage = "activities.images.image_storage."
        for patcher in (mock.patch(storage + "upload", lambda path, content, kind: self.files.__setitem__(path, content)),
                        mock.patch(storage + "download", lambda path: self.files[path]),
                        mock.patch(storage + "remove", lambda paths: [self.files.pop(path, None) for path in paths])):
            patcher.start()
            self.addCleanup(patcher.stop)

    def call(self, command, fake=None, owner=OWNER, **payload):
        llm_patch, env_patch = patched(fake or FakeLlm())
        with llm_patch, env_patch:
            return execute(self.database, json.dumps({"command": command, "owner": owner, **payload}))

    def ok(self, command, fake=None, **payload):
        result = self.call(command, fake, **payload)
        self.assertTrue(result["ok"], result)
        return result["data"]

    def create(self):
        return self.ok("generate", FakeLlm(exam_json(), APPROVED, rubric_json()),
                       request=valid_request(activityTypeId="prueba_solemne"))

    def with_logo(self):
        activity = self.create()
        image = self.ok("add-image", activityId=activity["id"], data=base64.b64encode(png()).decode())
        document = {**activity["document"], "logo": {"id": image["id"]}}
        return self.ok("update", activityId=activity["id"], document=document)

    def header_sizes(self, activity_id) -> list[tuple]:
        """Tamaño en píxeles de la imagen del encabezado de cada documento, en PDF y Word."""
        sizes = []
        for which in ("entregable", "rubrica", "pauta"):
            for file_format in ("pdf", "docx"):
                data = base64.b64decode(self.ok("export-pdf", activityId=activity_id, doc=which, format=file_format)["pdf"])
                if file_format == "pdf":
                    sizes.append(PdfReader(io.BytesIO(data)).pages[0].images[0].image.size)
                else:
                    header = Document(io.BytesIO(data)).sections[0].header.part
                    blob = next(rel.target_part.blob for rel in header.rels.values() if "image" in rel.reltype)
                    sizes.append(Image.open(io.BytesIO(blob)).size)
        return sizes

    def test_own_logo_goes_in_every_document_and_can_be_removed(self):
        activity = self.create()
        default = self.header_sizes(activity["id"])
        self.assertEqual(len(set(default)), 1)
        self.assertNotIn(SIZE, default)
        activity = self.with_logo()
        self.assertEqual(self.header_sizes(activity["id"]), [SIZE] * 6)
        document = {key: value for key, value in activity["document"].items() if key != "logo"}
        self.ok("update", activityId=activity["id"], document=document)
        self.assertEqual(self.files, {})
        self.assertEqual(self.header_sizes(activity["id"]), default)

    def test_logo_follows_copies_new_versions_and_regeneration(self):
        source = self.with_logo()
        copy = self.ok("reuse", activityId=source["id"], mode="copia", courseId=COURSE_ID, contentIndex=1,
                       durationMinutes=45, keepImages=False)
        self.assertNotEqual(copy["document"]["logo"]["id"], source["document"]["logo"]["id"])
        regenerated = self.ok("regenerate", FakeLlm(exam_json(), APPROVED, rubric_json()),
                              activityId=source["id"], request={})
        self.assertEqual(regenerated["document"]["logo"], source["document"]["logo"])
        self.ok("delete", activityId=source["id"])
        self.assertEqual(len(self.files), 1)
        self.assertEqual(self.header_sizes(copy["id"]), [SIZE] * 6)

    def test_only_the_logo_of_this_activity_is_accepted(self):
        source, other = self.with_logo(), self.create()
        for logo in ({"id": source["document"]["logo"]["id"]}, {"id": "no-uuid"}, {"url": "x"}, "udp"):
            result = self.call("update", activityId=other["id"], document={**other["document"], "logo": logo})
            self.assertEqual(result["code"], "validation", logo)
        self.assertFalse(self.call("export-pdf", owner="otro.docente", activityId=source["id"])["ok"])

    def test_any_proportion_fits_the_header(self):
        for size in ((800, 100), (100, 800), (300, 300)):
            width, height = logo_box(png(size))
            self.assertTrue(width <= LOGO_WIDTH + 0.01 and height <= LOGO_HEIGHT + 0.01, size)
            self.assertAlmostEqual(width / height, size[0] / size[1], places=2)


if __name__ == "__main__":
    unittest.main()
