"""Imágenes: procesamiento seguro, dueño, exportación y limpieza de archivos. El almacén se simula en memoria."""
import base64
import io
import json
import unittest
import uuid
from unittest import mock

from PIL import Image

from tests.helpers import OWNER, FakeLlm, activity_json, patched, rubric_json, temp_database, valid_request
from activity_flow import execute
from activities.guards import ValidationError
from activities.handout_schema import validate_section
from activities.image_processing import process_image


def picture(image_format="PNG", size=(300, 200), color=(20, 90, 160), **options) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, color).save(buffer, image_format, **options)
    return buffer.getvalue()


def call(database, **payload):
    return execute(database, json.dumps(payload))


class ProcessingTest(unittest.TestCase):
    def test_resizes_converts_webp_and_drops_metadata(self):
        exif = Image.Exif()
        exif[0x010E] = "ubicacion secreta"
        result = process_image(picture("JPEG", (4000, 1000), exif=exif))
        self.assertEqual((result["width"], result["height"]), (1600, 400))
        self.assertNotIn(b"ubicacion secreta", result["content"])
        self.assertEqual(process_image(picture("WEBP"))["contentType"], "image/jpeg")
        self.assertEqual(process_image(picture("PNG"))["contentType"], "image/png")

    def test_rejects_what_is_not_an_allowed_image(self):
        for data in (b"", b"<svg onload=alert(1)></svg>", b"%PDF-1.7", picture("GIF"), picture("PNG")[:40], b"0" * (9 * 1024 * 1024)):
            with self.assertRaises(ValidationError):
                process_image(data)

    def test_agents_cannot_attach_images(self):
        section = {"titulo": "Uno", "contenido": "Contenido suficiente",
                   "imagenes": [{"id": str(uuid.uuid4()), "descripcion": "Diagrama", "tamano": "mediana"}]}
        with self.assertRaises(ValidationError):
            validate_section(section, 1, {})
        self.assertEqual(len(validate_section(section, 1, {}, allow_images=True)["imagenes"]), 1)


class ImageFlowTest(unittest.TestCase):
    def setUp(self):
        self.database = temp_database()
        self.files = {}
        storage = "activities.images.image_storage."
        for patcher in (mock.patch(storage + "upload", lambda path, content, kind: self.files.__setitem__(path, content)),
                        mock.patch(storage + "download", lambda path: self.files[path]),
                        mock.patch(storage + "remove", lambda paths: [self.files.pop(path, None) for path in paths])):
            patcher.start()
            self.addCleanup(patcher.stop)
        llm_patch, env_patch = patched(FakeLlm(activity_json(), rubric_json()))
        with llm_patch, env_patch:
            self.activity = call(self.database, command="generate", owner=OWNER, request=valid_request())["data"]

    def upload(self, owner=OWNER, data=None):
        return call(self.database, command="add-image", owner=owner, activityId=self.activity["id"],
                    data=base64.b64encode(data or picture()).decode("ascii"))

    def save(self, image_ids):
        document = json.loads(json.dumps(self.activity["document"]))
        section = document["entregable"]["secciones"][0]
        section.pop("imagenes", None)
        if image_ids:
            section["imagenes"] = [{"id": item, "descripcion": "Diagrama del flujo", "leyenda": "Figura 1", "tamano": "completa"}
                                   for item in image_ids]
        return call(self.database, command="update", owner=OWNER, activityId=self.activity["id"], document=document)

    def export(self, file_format):
        result = call(self.database, command="export-pdf", owner=OWNER, activityId=self.activity["id"], format=file_format)
        return base64.b64decode(result["data"]["pdf"])

    def test_upload_save_and_export_to_pdf_and_word(self):
        plain = len(self.export("pdf"))
        image_id = self.upload()["data"]["id"]
        self.assertEqual(self.upload()["data"]["id"], image_id)  # la misma imagen no se guarda dos veces
        self.assertEqual(len(self.files), 1)
        self.assertTrue(self.save([image_id])["ok"])
        self.assertGreater(len(self.export("pdf")), plain)
        from docx import Document
        self.assertEqual(len(Document(io.BytesIO(self.export("docx"))).inline_shapes), 1)
        got = call(self.database, command="get-image", owner=OWNER, activityId=self.activity["id"], imageId=image_id)
        self.assertEqual(got["data"]["contentType"], "image/png")

    def test_other_teachers_and_unknown_ids_are_rejected(self):
        image_id = self.upload()["data"]["id"]
        self.assertEqual(self.upload(owner="otro.docente")["code"], "not_found")
        self.assertEqual(call(self.database, command="get-image", owner="otro.docente", activityId=self.activity["id"],
                              imageId=image_id)["code"], "not_found")
        self.assertEqual(self.save([str(uuid.uuid4())])["code"], "validation")
        self.assertEqual(self.upload(data=b"no es una imagen")["code"], "validation")

    def test_removed_images_and_deleted_activities_leave_no_files(self):
        first = self.upload()["data"]["id"]
        second = self.upload(data=picture(color=(200, 10, 10)))["data"]["id"]
        self.save([first, second])
        from docx import Document
        texts = [p.text for p in Document(io.BytesIO(self.export("docx"))).paragraphs]
        self.assertEqual([t for t in texts if t.startswith("Figura")], ["Figura 1", "Figura 2"])
        self.save([second])
        self.assertEqual(len(self.files), 1)
        self.assertTrue(call(self.database, command="delete", owner=OWNER, activityId=self.activity["id"])["data"]["deleted"])
        self.assertEqual(self.files, {})

    def test_regenerating_with_ai_keeps_the_teacher_images(self):
        image_id = self.upload()["data"]["id"]
        self.save([image_id])
        llm_patch, env_patch = patched(FakeLlm(activity_json(), rubric_json()))
        with llm_patch, env_patch:
            result = call(self.database, command="regenerate", owner=OWNER, activityId=self.activity["id"], request={})
        self.assertEqual(result["data"]["document"]["entregable"]["secciones"][0]["imagenes"][0]["id"], image_id)


if __name__ == "__main__":
    unittest.main()
