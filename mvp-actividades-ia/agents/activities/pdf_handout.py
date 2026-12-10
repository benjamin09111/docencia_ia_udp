"""Entregable del estudiante y pauta del docente, con el formato de los documentos de la facultad (guía de tarea y solemne)."""
import re

from .pdf_base import INK, INSTITUTION, MUTED, RED, UdpPdf, fmt

MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre",
          "noviembre", "diciembre"]


def due_date_label(value: str) -> str:
    """'2026-12-12T23:59' -> '12 de diciembre de 2026, 23:59 hrs.'"""
    date, time = value.split("T")
    year, month, day = (int(part) for part in date.split("-"))
    return f"{day} de {MONTHS[month - 1]} de {year}, {time} hrs."


def points_label(value, scale: str = "nota") -> str:
    unit = "décimas" if scale == "decimas" else ("punto" if float(value) == 1 else "puntos")
    return f"{fmt(value)} {unit}"


def course_label(course: dict) -> str:
    code = f" ({course['codigo']})" if course.get("codigo") else ""
    return f"{course.get('nombre', '')}{code}".strip()


def activity_meta(activity: dict) -> str:
    kind = activity["tipo"]["nombre"] + (f": {activity['tipo']['dinamica']['nombre']}" if activity["tipo"].get("dinamica") else "")
    people = f" · {activity['personasPorGrupo']} personas por grupo" if activity.get("personasPorGrupo") else ""
    time = f" · Tiempo: {activity['duracionMinutos']} minutos" if activity.get("duracionMinutos") else ""
    return f"{kind} · {activity['modalidad']}{time}{people}"


def task_title(pdf: UdpPdf, activity: dict, course: dict):
    pdf.ln(12)
    pdf.text_block(activity["titulo"], size=18, align="C", line=8)
    pdf.text_block(f"“{activity['contenido']}”", size=13, align="C", color=MUTED, line=6.5)
    pdf.ln(1)
    pdf.text_block(" · ".join(part for part in (course_label(course), activity_meta(activity)) if part), size=9, align="C", color=MUTED, line=4.5)
    pdf.ln(8)


def task_handout(pdf: UdpPdf, activity: dict, handout: dict, course: dict, pictures: dict):
    """Formato «guía de tarea»: problemas numerados con especificaciones y ejemplos en recuadro, y condiciones de entrega."""
    task_title(pdf, activity, course)
    pdf.text_block(handout["presentacion"])
    pdf.ln(2)
    pdf.text_block(f"Objetivo: {activity['objetivo']}", style="I")
    for number, section in enumerate(handout["secciones"], start=1):
        pdf.heading(f"{number}.- {section['titulo']}", size=12.5, space=5)
        pdf.rich(section["contenido"])
        pdf.pictures(section.get("imagenes", []), pictures)
        if section.get("especificaciones"):
            pdf.heading("Especificaciones:", size=11, style="BI", space=1)
            pdf.list_items(section["especificaciones"])
        for index, example in enumerate(section.get("ejemplos", []), start=1):
            rows = [(f"Ejemplo {index}:", "B"), (f"Input: {example['entrada']}", ""), (f"Output: {example['salida']}", "")]
            if example.get("explicacion"):
                rows.append((f"Explicación: {example['explicacion']}", ""))
            pdf.box(rows)
    pdf.heading("Instrucciones", size=12, style="BI", space=5)
    pdf.list_items(handout["instrucciones"], numbered=True, indent=0)
    conditions = [handout["entrega"], *handout.get("consideraciones", [])]
    if activity.get("fechaEntrega"):
        conditions.append(f"Fecha de entrega: {due_date_label(activity['fechaEntrega'])}")
    pdf.heading("Condiciones de entrega", size=12.5, style="BI", align="C", space=5)
    pdf.list_items(conditions, numbered=True, indent=0)


def student_box(pdf: UdpPdf, count: int, top: float):
    """Cuadro de puntaje por pregunta y nota, a la derecha del encabezado de la prueba."""
    labels = [f"{number})" for number in range(1, count + 1)] + ["Nota"]
    width, left = 42, pdf.w - pdf.r_margin - 42
    pdf.set_draw_color(*INK)
    pdf.set_line_width(0.3)
    pdf.set_font("Sans", size=11)
    for index, label in enumerate(labels):
        pdf.set_xy(left, top + index * 7)
        pdf.cell(width * 0.55, 7, label, border=1)
        pdf.cell(width * 0.45, 7, "", border=1)
    return top + len(labels) * 7


def exam_front(pdf: UdpPdf, activity: dict, handout: dict, course: dict):
    """Formato «solemne»: nombre y RUT, cuadro de puntajes, normas y artículo del reglamento."""
    pdf.ln(2)
    pdf.text_block(activity["titulo"], size=14, style="B", align="C", line=6.5)
    detail = course_label(course) + (f" · {activity['duracionMinutos']} minutos" if activity.get("duracionMinutos") else "")
    pdf.text_block(detail, size=10, align="C", color=MUTED, line=5)
    top = pdf.get_y() + 4
    bottom = student_box(pdf, len(handout["secciones"]), top)
    pdf.set_font("Sans", size=11)
    for index, label in enumerate(("Nombre:", "Rut:")):
        pdf.set_xy(pdf.l_margin, top + 6 + index * 12)
        pdf.cell(18, 7, label)
        pdf.cell(pdf.epw - 42 - 18 - 8, 7, "", border="B")
    pdf.set_y(max(bottom, top + 28) + 4)
    pdf.list_items(INSTITUTION["normasPrueba"] + handout["instrucciones"], marker="▪", size=9.5, indent=2)
    article = INSTITUTION["articuloPrueba"]
    pdf.text_block(article["titulo"], size=9, align="C", line=4.5)
    pdf.text_block(article["texto"], size=8.5, style="I", line=4)
    pdf.rule(3)


def exam_handout(pdf: UdpPdf, activity: dict, handout: dict, course: dict, scale: str, pictures: dict):
    exam_front(pdf, activity, handout, course)
    pdf.text_block(handout["presentacion"], size=10.5)
    for number, section in enumerate(handout["secciones"], start=1):
        if number > 1:
            pdf.add_page()
        pdf.heading(f"Pregunta {number}: {section['titulo']}", size=11.5, space=3)
        pdf.rich(section["contenido"], size=10.5)
        pdf.pictures(section.get("imagenes", []), pictures)
        for index, example in enumerate(section.get("ejemplos", []), start=1):
            pdf.box([(f"Ejemplo {index}:", "B"), (f"Input: {example['entrada']}", ""), (f"Output: {example['salida']}", "")], size=10)
        pdf.list_items([f"{part['texto']} [{points_label(part['puntos'], scale)}]" for part in section.get("partes", [])],
                       numbered=True, size=10.5, indent=2)
    pdf.ln(3)
    pdf.text_block(f"Entrega: {handout['entrega']}", size=10, style="I", color=MUTED)


def answer_key(pdf: UdpPdf, activity: dict, handout: dict, course: dict, scale: str):
    """Pauta de corrección (solo docente): puntos por parte y solución modelo de cada pregunta, en rojo como en la solemne."""
    pdf.ln(2)
    pdf.text_block(f"Pauta de corrección: {activity['titulo']}", size=14, style="B", align="C", line=6.5)
    pdf.text_block(course_label(course) + " · Documento exclusivo del docente", size=10, align="C", color=MUTED, line=5)
    for number, section in enumerate(handout["secciones"], start=1):
        total = sum(part["puntos"] for part in section.get("partes", []))
        scored = f" ({points_label(total, scale)})" if section.get("partes") else ""
        pdf.heading(f"Pregunta {number}: {section['titulo']}{scored}", size=11.5, space=5)
        pdf.list_items([f"{part['texto']} [{points_label(part['puntos'], scale)}]" for part in section.get("partes", [])],
                       numbered=True, size=10, indent=2)
        pdf.heading("Solución modelo:" if section.get("partes") else "Respuesta esperada:", size=10.5, style="B", space=1)
        pdf.rich(re.sub(r"^\s*soluci[oó]n modelo\s*:?\s*", "", section.get("pauta", ""), flags=re.IGNORECASE), size=10, color=RED)
