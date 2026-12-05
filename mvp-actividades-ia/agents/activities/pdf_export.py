"""Exportación a PDF (fpdf2) del entregable del estudiante y su rúbrica. La guía docente no se exporta."""
from fpdf import FPDF
from fpdf.fonts import FontFace

REPLACEMENTS = {"“": '"', "”": '"', "‘": "'", "’": "'", "–": "-", "—": "-",
                "•": "-", "…": "...", "≤": "<=", "≥": ">=", " ": " ", "→": "->"}
INK, MUTED, TEAL, PALE = (38, 56, 65), (97, 113, 122), (15, 92, 110), (233, 243, 245)


def latin(value) -> str:
    """Las fuentes base del PDF usan Latin-1 (cubre español); el resto se reemplaza."""
    text = str(value)
    for source, target in REPLACEMENTS.items():
        text = text.replace(source, target)
    return text.encode("latin-1", "replace").decode("latin-1")


MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre",
          "noviembre", "diciembre"]


def due_date_label(value: str) -> str:
    """'2026-12-12T23:59' -> '12 de diciembre de 2026, 23:59 hrs.'"""
    date, time = value.split("T")
    year, month, day = (int(part) for part in date.split("-"))
    return f"{day} de {MONTHS[month - 1]} de {year}, {time} hrs."


def points(value) -> str:
    return f"{value:g}"


class ActivityPdf(FPDF):
    def __init__(self, course_label: str):
        super().__init__(format="A4")
        self.course_label = latin(course_label)
        self.set_auto_page_break(auto=True, margin=15)
        self.set_margins(15, 15, 15)

    def footer(self):
        self.set_y(-12)
        self.set_font("Helvetica", size=8)
        self.set_text_color(*MUTED)
        self.cell(0, 5, f"{self.course_label}  |  Página {self.page_no()}", align="C")

    def heading(self, label: str):
        self.ln(3)
        self.set_font("Helvetica", "B", 11)
        self.set_text_color(*TEAL)
        self.cell(0, 7, latin(label), new_x="LMARGIN", new_y="NEXT")
        self.set_text_color(*INK)

    def paragraph(self, value: str, size: int = 10, style: str = "", align: str = "L"):
        self.set_font("Helvetica", style, size)
        self.multi_cell(0, size * 0.52, latin(value), align=align, new_x="LMARGIN", new_y="NEXT")


def student_header(pdf: ActivityPdf):
    """Datos del estudiante (Prueba o Solemne). Pendiente: reemplazar por la plantilla oficial de pruebas."""
    pdf.ln(2)
    pdf.set_font("Helvetica", size=10)
    pdf.set_draw_color(*MUTED)
    for labels in (("Nombre:", None), ("RUT:", "Sección:")):
        width = pdf.epw if labels[1] is None else pdf.epw / 2
        for label in filter(None, labels):
            pdf.cell(width, 8, latin(label), border="B")
        pdf.ln(9)
    pdf.ln(2)


def handout_page(pdf: ActivityPdf, activity: dict, handout: dict, with_student_header: bool = False):
    """Entregable del estudiante: lo que el alumno lee y desarrolla. La guía docente nunca va al PDF."""
    pdf.add_page()
    pdf.set_font("Helvetica", size=9)
    pdf.set_text_color(*MUTED)
    pdf.cell(0, 5, pdf.course_label, new_x="LMARGIN", new_y="NEXT")
    pdf.set_text_color(*INK)
    pdf.paragraph(activity["titulo"], size=17, style="B")
    kind = activity["tipo"]["nombre"] + (f": {activity['tipo']['dinamica']['nombre']}" if activity["tipo"].get("dinamica") else "")
    people = f"  |  {activity['personasPorGrupo']} personas por grupo" if activity.get("personasPorGrupo") else ""
    time = f"  |  Tiempo: {activity['duracionMinutos']} minutos" if activity.get("duracionMinutos") else ""
    meta = f"{kind}  |  {activity['modalidad']}{time}{people}"
    pdf.set_text_color(*MUTED)
    pdf.paragraph(meta, size=9)
    pdf.paragraph(f"Contenido: {activity['contenido']}", size=9)
    pdf.set_text_color(*INK)
    if with_student_header:
        student_header(pdf)
    pdf.ln(2)
    pdf.paragraph(handout["presentacion"])
    pdf.heading("Objetivo")
    pdf.paragraph(activity["objetivo"])
    for section in handout["secciones"]:
        pdf.heading(section["titulo"])
        pdf.paragraph(section["contenido"])
    pdf.heading("Instrucciones")
    for index, step in enumerate(handout["instrucciones"], start=1):
        pdf.paragraph(f"{index}. {step}")
        pdf.ln(1)
    if activity.get("fechaEntrega"):
        pdf.paragraph(f"{len(handout['instrucciones']) + 1}. Fecha límite de entrega: {due_date_label(activity['fechaEntrega'])}", style="B")
    pdf.heading("Entrega")
    pdf.paragraph(handout["entrega"])
    if handout.get("consideraciones"):
        pdf.heading("Consideraciones")
        for item in handout["consideraciones"]:
            pdf.paragraph(f"- {item}")


def rubric_page(pdf: ActivityPdf, rubric: dict):
    pdf.add_page(orientation="landscape")
    pdf.paragraph("Rúbrica de evaluación", size=15, style="B")
    pdf.set_text_color(*MUTED)
    pdf.paragraph(f"Puntaje total: {points(rubric['puntajeTotal'])}  |  Exigencia: {points(rubric['exigencia'])}%  |  "
                  f"Puntaje de aprobación: {points(rubric['puntajeAprobacion'])}", size=9)
    pdf.set_text_color(*INK)
    pdf.ln(3)
    levels = rubric["niveles"]
    level_width = (pdf.epw - 60) / len(levels)
    pdf.set_font("Helvetica", size=8)
    heading_style = FontFace(emphasis="BOLD", color=(255, 255, 255), fill_color=TEAL)
    with pdf.table(col_widths=(60, *([level_width] * len(levels))), width=pdf.epw, line_height=4.2,
                   text_align="LEFT", headings_style=heading_style, padding=1.6) as table:
        header = table.row()
        header.cell("Criterio")
        for level in levels:
            header.cell(latin(f"{level['nombre']} ({points(level['porcentaje'])}%)"))
        for criterion in rubric["criterios"]:
            row = table.row()
            description = f"\n{criterion['descripcion']}" if criterion["descripcion"] else ""
            row.cell(latin(f"{criterion['nombre']} ({points(criterion['puntaje'])} pts){description}"),
                     style=FontFace(fill_color=PALE))
            for level in levels:
                score = round(criterion["puntaje"] * level["porcentaje"] / 100, 2)
                row.cell(latin(f"{criterion['descriptores'][level['id']]}\n[{points(score)} pts]"))


def render_pdf(document: dict, course: dict, student_header: bool = False) -> bytes:
    label = f"{course.get('nombre', '')} {('(' + course['codigo'] + ')') if course.get('codigo') else ''}".strip()
    pdf = ActivityPdf(label or "Actividad")
    pdf.set_title(latin(document["actividad"]["titulo"]))
    pdf.set_creator("Aula - Actividades IA")
    handout_page(pdf, document["actividad"], document["entregable"], student_header)
    if document.get("rubrica"):
        rubric_page(pdf, document["rubrica"])
    return bytes(pdf.output())
