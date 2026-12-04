from html import escape
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


def paragraph(text, style=None):
    style_xml = f'<w:pStyle w:val="{style}"/>' if style else ""
    return f'<w:p><w:pPr>{style_xml}</w:pPr><w:r><w:t xml:space="preserve">{escape(text)}</w:t></w:r></w:p>'


def main():
    paragraphs = [
        ("PLANTILLA DE PROGRAMA DE ASIGNATURA", "Title"),
        ("I. Identificación", "Heading1"),
        ("- Nombre: [Nombre del curso]", None),
        ("- Código: [Código del curso]", None),
        ("- Créditos: [Cantidad]", None),
        ("- Duración: [Semestral / anual]", None),
        ("- Ubicación en plan de estudio: [Semestre]", None),
        ("- Requisitos: [Requisitos]", None),
        ("- Sesiones semanales: [Detalle]", None),
        ("II. Descripción del curso", "Heading1"),
        ("[Propósito, alcance y contexto del curso.]", None),
        ("III. Resultados de aprendizaje", "Heading1"),
        ("1. [Resultado de aprendizaje 1]", None),
        ("2. [Resultado de aprendizaje 2]", None),
        ("IV. Unidades Temáticas", "Heading1"),
        ("1. [Unidad o contenido 1]", None),
        ("2. [Unidad o contenido 2]", None),
        ("V. Metodología", "Heading1"),
        ("[Metodología, actividades y dedicación esperada.]", None),
        ("VI. Evaluación", "Heading1"),
        ("[Instrumentos, condiciones y criterios de evaluación.]", None),
        ("Nota Final = [Porcentaje y componente]", None),
        ("VII. Bibliografía Básica", "Heading1"),
        ("- [Referencia bibliográfica 1]", None),
        ("- [Referencia bibliográfica 2]", None),
    ]
    body = "".join(paragraph(text, style) for text, style in paragraphs)
    body += '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>'
    document = f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>{body}</w:body></w:document>'
    content_types = '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'
    relationships = '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'
    document_relationships = '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>'
    output = Path(__file__).parents[1] / "public" / "plantilla-curso.docx"
    output.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(output, "w", ZIP_DEFLATED) as docx:
        docx.writestr("[Content_Types].xml", content_types)
        docx.writestr("_rels/.rels", relationships)
        docx.writestr("word/document.xml", document)
        docx.writestr("word/_rels/document.xml.rels", document_relationships)


if __name__ == "__main__":
    main()
