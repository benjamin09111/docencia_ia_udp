"""Rúbrica en PDF con la estructura de las rúbricas de la facultad: tabla de puntajes, subtotales, total y descuentos."""
from datetime import date

from fpdf.fonts import FontFace

from .pdf_base import INSTITUTION, INK, UdpPdf, fmt

NAVY, CYAN, HEADER_FILL, SUBTOTAL_FILL = (10, 42, 94), (20, 150, 210), (242, 242, 242), (248, 248, 248)


def version_label() -> str:
    return f"(versión {INSTITUTION.get('versionRubrica', '1.0')}, {date.today().strftime('%d.%m.%y')})"


def cell_points(rubric: dict, criterion: dict, level: dict) -> str:
    return fmt(criterion["puntaje"] * level["porcentaje"] / 100)


def intro_text(rubric: dict, activity: dict) -> str:
    levels = len(rubric["niveles"])
    base = f"Cada criterio tiene {levels} niveles; el puntaje entre paréntesis es el que se asigna en ese nivel."
    if rubric.get("escala") == "decimas":
        return f"{base} Los puntajes están expresados en décimas: el total ({fmt(rubric['puntajeTotal'])} décimas como máximo) se suma a la nota."
    return (f"{base} El puntaje total es {fmt(rubric['puntajeTotal'])}; con una exigencia de {fmt(rubric['exigencia'])} % la nota 4,0 "
            f"corresponde a {fmt(rubric['puntajeAprobacion'])} puntos.")


def groups_of(criteria: list[dict]) -> list[tuple[str | None, list[tuple[int, dict]]]]:
    result: list[tuple[str | None, list[tuple[int, dict]]]] = []
    for number, criterion in enumerate(criteria, start=1):
        group = criterion.get("grupo")
        if not result or result[-1][0] != group:
            result.append((group, []))
        result[-1][1].append((number, criterion))
    return result


def rubric_pdf(document: dict, course: dict, logo: bytes | None = None) -> UdpPdf:
    rubric, activity = document["rubrica"], document["actividad"]
    levels = rubric["niveles"]
    pdf = UdpPdf(orientation="L" if len(levels) > 4 else "P", logo=logo)
    pdf.add_page()
    pdf.ln(4)
    pdf.set_font("Sans", "B", 18)
    pdf.set_text_color(*NAVY)
    pdf.multi_cell(pdf.epw, 8.5, f"Rúbrica {activity['titulo']}", align="C", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Sans", size=9)
    pdf.cell(pdf.epw, 5, version_label(), align="R", new_x="LMARGIN", new_y="NEXT")
    pdf.set_text_color(*INK)
    pdf.set_font("Sans", "B", 13)
    pdf.set_text_color(*CYAN)
    pdf.cell(pdf.epw, 8, "Tabla de puntajes", new_x="LMARGIN", new_y="NEXT")
    pdf.set_text_color(*INK)
    pdf.text_block(intro_text(rubric, activity), size=10.5, line=5)
    pdf.ln(2)
    score_table(pdf, rubric, levels)
    discounts_table(pdf, rubric.get("descuentos", []))
    return pdf


def score_table(pdf: UdpPdf, rubric: dict, levels: list[dict]):
    first, points = (pdf.epw * 0.17, pdf.epw * 0.06)
    each = (pdf.epw - first - points) / len(levels)
    heading = FontFace(emphasis="BOLD", fill_color=HEADER_FILL)
    pdf.set_font("Sans", size=8.5)
    pdf.set_draw_color(*INK)
    with pdf.table(col_widths=(first, points, *([each] * len(levels))), width=pdf.epw, line_height=4.3, text_align="LEFT",
                   headings_style=heading, padding=1.6, borders_layout="ALL") as table:
        header = table.row()
        for label in ("Criterio", "Pts."):
            header.cell(label)
        for level in levels:
            header.cell(f"{level['nombre']} ({fmt(level['porcentaje'])} %)")
        for group, items in groups_of(rubric["criterios"]):
            for number, criterion in items:
                row = table.row()
                row.cell(f"{number}. {criterion['nombre']}")
                row.cell(fmt(criterion["puntaje"]))
                for level in levels:
                    row.cell(f"({cell_points(rubric, criterion, level)}) {criterion['descriptores'][level['id']]}")
            if group:
                subtotal = table.row()
                subtotal.cell(f"Subtotal {group.lower()}", style=FontFace(emphasis="BOLD", fill_color=SUBTOTAL_FILL))
                subtotal.cell(fmt(sum(criterion["puntaje"] for _, criterion in items)), style=FontFace(emphasis="BOLD", fill_color=SUBTOTAL_FILL))
                subtotal.cell("", colspan=len(levels))
        total = table.row()
        total.cell("Total", style=FontFace(emphasis="BOLD"))
        total.cell(fmt(rubric["puntajeTotal"]), style=FontFace(emphasis="BOLD"))
        total.cell("", colspan=len(levels))


def discounts_table(pdf: UdpPdf, discounts: list[dict]):
    if not discounts:
        return
    pdf.ln(6)
    if pdf.get_y() > pdf.h - 60:
        pdf.add_page()
    pdf.set_font("Sans", "B", 13)
    pdf.set_text_color(*CYAN)
    pdf.cell(pdf.epw, 8, "Descuentos y condiciones", new_x="LMARGIN", new_y="NEXT")
    pdf.set_text_color(*INK)
    pdf.set_font("Sans", size=9)
    single_column = all(not item.get("cambio") for item in discounts)
    widths = (1.0,) if single_column else (0.38, 0.62)
    with pdf.table(col_widths=widths, width=pdf.epw, line_height=4.4, text_align="LEFT",
                   headings_style=FontFace(emphasis="BOLD", fill_color=HEADER_FILL), padding=1.8) as table:
        header = table.row()
        header.cell("Situación")
        if not single_column:
            header.cell("Cambios en la nota")
        for item in discounts:
            row = table.row()
            row.cell(item["situacion"])
            if not single_column:
                row.cell(item["cambio"])
