"""Exportación a Word (.docx) editable: mismo contenido y orden que los PDF, para que el docente ajuste el documento a mano."""
import io
import re

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Mm, Pt, RGBColor

from .pdf_base import ASSETS, FENCE, INSTITUTION, LIST_ITEM, figure_caption, fmt, image_box, logo_box
from .pdf_handout import activity_meta, course_label, due_date_label, points_label
from .pdf_rubric import groups_of, intro_text, version_label

RED = RGBColor(200, 0, 0)


def _shade(element, fill: str):
    properties = element.get_or_add_pPr() if hasattr(element, "get_or_add_pPr") else element.get_or_add_tcPr()
    shading = OxmlElement("w:shd")
    shading.set(qn("w:val"), "clear")
    shading.set(qn("w:fill"), fill)
    properties.append(shading)


def new_document(landscape: bool = False, logo: bytes | None = None) -> Document:
    doc = Document()
    style = doc.styles["Normal"]
    style.font.name, style.font.size = "Arial", Pt(11)
    section = doc.sections[0]
    if landscape:
        section.page_width, section.page_height = section.page_height, section.page_width
    for side in ("left_margin", "right_margin"):
        setattr(section, side, Mm(20))
    header = section.header.paragraphs[0]
    if logo:
        width, height = logo_box(logo)
        header.add_run().add_picture(io.BytesIO(logo), width=Mm(width), height=Mm(height))
    else:
        header.add_run().add_picture(str(ASSETS / INSTITUTION["logos"][0]["archivo"]), width=Mm(50))
    header.add_run("\t\t" + INSTITUTION["facultad"]).font.size = Pt(10)
    return doc


def paragraph(doc, text="", bold=False, italic=False, size=11, align=None, color=None):
    item = doc.add_paragraph()
    run = item.add_run(text)
    run.bold, run.italic, run.font.size = bold, italic, Pt(size)
    if color:
        run.font.color.rgb = color
    if align == "center":
        item.alignment = WD_ALIGN_PARAGRAPH.CENTER
    return item


def code(doc, block: str):
    for line in block.split("\n"):
        item = doc.add_paragraph()
        item.paragraph_format.space_after = Pt(0)
        _shade(item._p, "F2F1EA")
        run = item.add_run(line or " ")
        run.font.name, run.font.size = "Courier New", Pt(9)


def rich(doc, value: str, color=None):
    position = 0
    for match in FENCE.finditer(value):
        prose(doc, value[position:match.start()], color)
        code(doc, match.group(1).strip("\n"))
        position = match.end()
    prose(doc, value[position:], color)


def prose(doc, value: str, color=None):
    for block in re.split(r"\n\s*\n", value.strip("\n")):
        lines = [line for line in block.split("\n") if line.strip()]
        for line in lines:
            item = LIST_ITEM.match(line)
            paragraph(doc, f"●  {item.group(1)}" if item else line, color=color)


def numbered(doc, items: list[str]):
    for number, item in enumerate(items, start=1):
        paragraph(doc, f"{number}.-  {item}")


def insert_pictures(doc, references: list[dict], contents: dict):
    page = doc.sections[0]
    available = (page.page_width - page.left_margin - page.right_margin) / Mm(1)
    for reference in references:
        content = contents.get(reference["id"])
        if not content:
            continue
        width, _ = image_box(content, reference["tamano"], available)
        holder = doc.add_paragraph()
        holder.alignment = WD_ALIGN_PARAGRAPH.CENTER
        shape = holder.add_run().add_picture(io.BytesIO(content), width=Mm(width))
        shape._inline.docPr.set("descr", reference["descripcion"])
        paragraph(doc, figure_caption(len(doc.inline_shapes), reference.get("leyenda")), italic=True, size=9, align="center")


def handout_docx(doc, activity: dict, handout: dict, course: dict, exam: bool, scale: str, pictures: dict):
    paragraph(doc, activity["titulo"], bold=exam, size=18 if not exam else 14, align="center")
    paragraph(doc, f"“{activity['contenido']}”" if not exam else course_label(course), size=12, align="center", color=RGBColor(110, 110, 110))
    paragraph(doc, " · ".join(part for part in (course_label(course), activity_meta(activity)) if part), size=9, align="center")
    if exam:
        paragraph(doc, "Nombre: ______________________________     Rut: ______________")
        for rule in INSTITUTION["normasPrueba"] + handout["instrucciones"]:
            paragraph(doc, f"▪  {rule}", size=9.5)
        paragraph(doc, INSTITUTION["articuloPrueba"]["titulo"], size=9, align="center")
        paragraph(doc, INSTITUTION["articuloPrueba"]["texto"], italic=True, size=8.5)
    paragraph(doc, handout["presentacion"])
    if not exam:
        paragraph(doc, f"Objetivo: {activity['objetivo']}", italic=True)
    for number, section in enumerate(handout["secciones"], start=1):
        paragraph(doc, f"Pregunta {number}: {section['titulo']}" if exam else f"{number}.- {section['titulo']}", bold=True, size=12.5)
        rich(doc, section["contenido"])
        insert_pictures(doc, section.get("imagenes", []), pictures)
        if section.get("especificaciones"):
            paragraph(doc, "Especificaciones:", bold=True, italic=True)
            for item in section["especificaciones"]:
                paragraph(doc, f"●  {item}")
        for index, example in enumerate(section.get("ejemplos", []), start=1):
            cell = doc.add_table(rows=1, cols=1, style="Table Grid").rows[0].cells[0]
            cell.text = f"Ejemplo {index}:\nInput: {example['entrada']}\nOutput: {example['salida']}" + (
                f"\nExplicación: {example['explicacion']}" if example.get("explicacion") else "")
        numbered(doc, [f"{part['texto']} [{points_label(part['puntos'], scale)}]" for part in section.get("partes", [])])
    if not exam:
        paragraph(doc, "Instrucciones", bold=True, italic=True, size=12)
        numbered(doc, handout["instrucciones"])
        conditions = [handout["entrega"], *handout.get("consideraciones", [])]
        if activity.get("fechaEntrega"):
            conditions.append(f"Fecha de entrega: {due_date_label(activity['fechaEntrega'])}")
        paragraph(doc, "Condiciones de entrega", bold=True, italic=True, size=12.5, align="center")
        numbered(doc, conditions)


def key_docx(doc, activity: dict, handout: dict, course: dict, scale: str):
    paragraph(doc, f"Pauta de corrección: {activity['titulo']}", bold=True, size=14, align="center")
    paragraph(doc, course_label(course) + " · Documento exclusivo del docente", size=10, align="center")
    for number, section in enumerate(handout["secciones"], start=1):
        total = sum(part["puntos"] for part in section.get("partes", []))
        scored = f" ({points_label(total, scale)})" if section.get("partes") else ""
        paragraph(doc, f"Pregunta {number}: {section['titulo']}{scored}", bold=True, size=12)
        numbered(doc, [f"{part['texto']} [{points_label(part['puntos'], scale)}]" for part in section.get("partes", [])])
        paragraph(doc, "Solución modelo:" if section.get("partes") else "Respuesta esperada:", bold=True)
        rich(doc, re.sub(r"^\s*soluci[oó]n modelo\s*:?\s*", "", section.get("pauta", ""), flags=re.IGNORECASE), RED)


def rubric_docx(doc, document: dict):
    rubric, levels = document["rubrica"], document["rubrica"]["niveles"]
    paragraph(doc, f"Rúbrica {document['actividad']['titulo']}", bold=True, size=18, align="center", color=RGBColor(10, 42, 94))
    paragraph(doc, version_label(), size=9).alignment = WD_ALIGN_PARAGRAPH.RIGHT
    paragraph(doc, "Tabla de puntajes", bold=True, size=13, color=RGBColor(20, 150, 210))
    paragraph(doc, intro_text(rubric, document["actividad"]))
    table = doc.add_table(rows=1, cols=len(levels) + 2, style="Table Grid")
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    for cell, label in zip(table.rows[0].cells, ["Criterio", "Pts.", *[f"{level['nombre']} ({fmt(level['porcentaje'])} %)" for level in levels]]):
        cell.text = label
        cell.paragraphs[0].runs[0].bold = True
        _shade(cell._tc, "F2F2F2")
    for group, items in groups_of(rubric["criterios"]):
        for number, criterion in items:
            row = table.add_row().cells
            row[0].text, row[1].text = f"{number}. {criterion['nombre']}", fmt(criterion["puntaje"])
            for cell, level in zip(row[2:], levels):
                cell.text = f"({fmt(criterion['puntaje'] * level['porcentaje'] / 100)}) {criterion['descriptores'][level['id']]}"
        if group:
            row = table.add_row().cells
            row[0].text, row[1].text = f"Subtotal {group.lower()}", fmt(sum(criterion["puntaje"] for _, criterion in items))
    row = table.add_row().cells
    row[0].text, row[1].text = "Total", fmt(rubric["puntajeTotal"])
    if rubric.get("descuentos"):
        paragraph(doc, "Descuentos y condiciones", bold=True, size=13, color=RGBColor(20, 150, 210))
        extra = doc.add_table(rows=1, cols=2, style="Table Grid")
        extra.rows[0].cells[0].text, extra.rows[0].cells[1].text = "Situación", "Cambios en la nota"
        for item in rubric["descuentos"]:
            cells = extra.add_row().cells
            cells[0].text, cells[1].text = item["situacion"], item["cambio"]


def render_docx(document: dict, course: dict, kind: dict | None = None, which: str = "entregable",
                pictures: dict | None = None, logo: bytes | None = None) -> bytes:
    kind = kind or {}
    scale = (document.get("rubrica") or {}).get("escala", "nota")
    if which == "rubrica":
        if not document.get("rubrica"):
            raise ValueError("La actividad no tiene rúbrica.")
        doc = new_document(landscape=len(document["rubrica"]["niveles"]) > 4, logo=logo)
        rubric_docx(doc, document)
    else:
        doc = new_document(logo=logo)
        if which == "pauta":
            if not kind.get("pauta"):
                raise ValueError("Este tipo de actividad no tiene pauta de corrección.")
            key_docx(doc, document["actividad"], document["entregable"], course, scale)
        else:
            handout_docx(doc, document["actividad"], document["entregable"], course, kind.get("formato") == "prueba", scale,
                         pictures or {})
    buffer = io.BytesIO()
    doc.save(buffer)
    return buffer.getvalue()
