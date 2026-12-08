"""Exportación a PDF (fpdf2): entregable del estudiante, rúbrica y pauta de corrección, todos sobre la misma hoja UDP."""
from .pdf_base import UdpPdf
from .pdf_handout import answer_key, exam_handout, task_handout
from .pdf_rubric import rubric_pdf

DOCUMENTS = ("entregable", "rubrica", "pauta")


def render_pdf(document: dict, course: dict, kind: dict | None = None, which: str = "entregable",
               pictures: dict | None = None) -> bytes:
    """`which`: «entregable» (lo que recibe el estudiante), «rubrica» o «pauta» (solo pruebas, exclusivo del docente)."""
    kind = kind or {}
    activity, handout, rubric = document["actividad"], document["entregable"], document.get("rubrica")
    scale = (rubric or {}).get("escala", "nota")
    logo = (pictures or {}).get((document.get("logo") or {}).get("id"))
    if which == "rubrica":
        if not rubric:
            raise ValueError("La actividad no tiene rúbrica.")
        pdf = rubric_pdf(document, course, logo)
    else:
        pdf = UdpPdf(logo=logo)
        pdf.add_page()
        if which == "pauta":
            if not kind.get("pauta"):
                raise ValueError("Este tipo de actividad no tiene pauta de corrección.")
            answer_key(pdf, activity, handout, course, scale)
        elif kind.get("formato") == "prueba":
            exam_handout(pdf, activity, handout, course, scale, pictures or {})
        else:
            task_handout(pdf, activity, handout, course, pictures or {})
    pdf.set_title(activity["titulo"])
    pdf.set_creator("Aula - Actividades IA")
    return bytes(pdf.output())
