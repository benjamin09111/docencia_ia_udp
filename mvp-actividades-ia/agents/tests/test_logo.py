"""Logo de los documentos: el de la UDP por defecto; se elige en Configuración y vale para todos los PDF y Word."""
import base64
import io
import json
import unittest
from unittest import mock

import psycopg
from docx import Document
from PIL import Image
from pypdf import PdfReader

from tests.helpers import (APPROVED, OWNER, FakeLlm, exam_json, patched, rubric_json, temp_database, valid_request)
from activities.pdf_base import LOGO_HEIGHT, LOGO_WIDTH, logo_box
from activity_flow import execute

SIZE = (200, 150)
OTHER = "pruebas.sandbox.otro"


def png(size=SIZE, color=(30, 60, 90)) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, color).save(buffer, "PNG")
    return buffer.getvalue()


class LogoTest(unittest.TestCase):
    def setUp(self):
        self.database = temp_database()
        self.files = {}
        storage = "activities.logos.image_storage."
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

    def upload(self, content=None, filename="Mi facultad.png"):
        return self.ok("logo-add", data=base64.b64encode(content or png()).decode(), filename=filename)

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

    def test_default_is_udp_and_the_chosen_logo_applies_to_every_document(self):
        before = self.create()
        listed = self.ok("logo-list")
        self.assertEqual((listed["selected"], [item["id"] for item in listed["platform"]], listed["own"]), ("udp", ["udp"], []))
        default = self.header_sizes(before["id"])
        self.assertEqual(len(set(default)), 1)
        uploaded = self.upload()
        own = uploaded["own"][0]
        self.assertEqual((own["nombre"], uploaded["selected"]), ("Mi facultad", own["id"]))
        # Vale para lo ya creado y para lo nuevo, sin tocar cada actividad.
        self.assertEqual(self.header_sizes(before["id"]), [SIZE] * 6)
        self.assertEqual(self.ok("logo-select", logoId="udp")["selected"], "udp")
        self.assertEqual(self.header_sizes(before["id"]), default)
        self.assertEqual(len(self.files), 1)  # elegir la UDP no borra el logo subido

    def test_several_logos_without_duplicates_and_deleting_the_one_in_use(self):
        first = self.upload()["selected"]
        second = self.upload(png(color=(200, 0, 0)), "Otro.png")["selected"]
        repeated = self.upload()
        self.assertEqual((len(repeated["own"]), repeated["selected"]), (2, first))
        remaining = self.ok("logo-delete", logoId=first)
        self.assertEqual((remaining["selected"], [item["id"] for item in remaining["own"]]), ("udp", [second]))
        self.assertEqual(len(self.files), 1)
        self.assertEqual(self.ok("logo-get", logoId=second)["contentType"], "image/png")
        self.assertEqual(self.ok("logo-get", logoId="udp")["contentType"], "image/png")
        for number in range(5):
            self.upload(png(color=(number, 0, 0)))
        full = self.call("logo-add", data=base64.b64encode(png(color=(0, 99, 0))).decode())
        self.assertEqual(full["code"], "validation")

    def test_another_teacher_cannot_see_use_or_delete_my_logo(self):
        def clean():
            with psycopg.connect(self.database) as connection:
                connection.execute("DELETE FROM teacher_settings WHERE owner = %s", (OTHER,))

        self.addCleanup(clean)
        mine = self.upload()["selected"]
        other = self.ok("logo-list", owner=OTHER)
        self.assertEqual((other["own"], other["selected"]), ([], "udp"))
        for command in ("logo-get", "logo-select", "logo-delete"):
            self.assertEqual(self.call(command, owner=OTHER, logoId=mine)["code"], "validation", command)
        for payload in ({"logoId": "udp"}, {"logoId": "../x"}, {}):
            self.assertEqual(self.call("logo-delete", **payload)["code"], "validation", payload)
        self.assertEqual(self.call("logo-add", data="no es base64")["code"], "validation")
        self.assertEqual(self.call("logo-add", data=base64.b64encode(b"hola").decode())["code"], "validation")
        self.assertEqual(self.ok("logo-list")["selected"], mine)

    def test_any_proportion_fits_the_header(self):
        for size in ((800, 100), (100, 800), (300, 300)):
            width, height = logo_box(png(size))
            self.assertTrue(width <= LOGO_WIDTH + 0.01 and height <= LOGO_HEIGHT + 0.01, size)
            self.assertAlmostEqual(width / height, size[0] / size[1], places=2)


if __name__ == "__main__":
    unittest.main()
