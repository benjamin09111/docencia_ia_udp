import argparse
import json
import zipfile
from xml.etree import ElementTree
import re
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

from pypdf import PdfReader
import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

PARSER_VERSION = 4


def connect():
    database_url = __import__("os").environ.get("DATABASE_URL", "").strip()
    if not database_url:
        raise RuntimeError("Falta configurar DATABASE_URL para Supabase.")
    return psycopg.connect(database_url, row_factory=dict_row)


def clean_text(value: str):
    return re.sub(r"\s+", " ", value).strip()


def extract_text(source_path: str):
    if source_path.lower().endswith(".docx"):
        with zipfile.ZipFile(source_path) as document:
            xml = document.read("word/document.xml")
        root = ElementTree.fromstring(xml)
        namespace = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
        paragraphs = []
        for paragraph in root.iter(namespace + "p"):
            value = "".join(node.text or "" for node in paragraph.iter(namespace + "t"))
            if value.strip(): paragraphs.append(value)
        text = "\n".join(paragraphs).strip()
    else:
        reader = PdfReader(source_path)
        pages = [page.extract_text() or "" for page in reader.pages]
        text = "\n".join(pages).strip()
    if not clean_text(text):
        raise ValueError("No se pudo extraer texto del PDF. Verifica que no sea un documento escaneado.")
    return text[:50000]


def infer_course(source_name: str, text: str):
    code_match = re.search(r"(?:Código|Codigo)\s*:\s*([A-Z]{2,5}[-\s]?\d{3,5})", text, re.IGNORECASE)
    if not code_match:
        code_match = re.search(r"\b[A-Z]{3,4}[-\s]?\d{4}(?:_[A-Z]{2}\d{2})?\b", text)
    code = (code_match.group(1) if code_match and code_match.lastindex else code_match.group(0) if code_match else None)
    code = code.replace(" ", "") if code else None
    title_match = re.search(r"PROGRAMA\s+DE\s+ASIGNATURA\s*(.+?)(?=\s+I\.\s*Identificaci)", text, re.IGNORECASE | re.DOTALL)
    if not title_match:
        title_match = re.search(r"(?:-\s*)?(?:Nombre|Asignatura|Curso)\s*[:\-]\s*([^\n]{4,120})", text, re.IGNORECASE)
    name = clean_text(title_match.group(1)) if title_match else Path(source_name).stem.replace("_", " ").title()

    headings = list(re.finditer(r"(?m)^\s*([IVX]+)\.\s*([^\n]+)", text))
    sections = {}
    for index, heading in enumerate(headings):
        end = headings[index + 1].start() if index + 1 < len(headings) else len(text)
        sections[clean_text(heading.group(1))] = {"title": clean_text(heading.group(2)), "text": text[heading.end():end]}

    def find_section(*terms):
        for section in sections.values():
            if any(term in section["title"].lower() for term in terms):
                return section["text"]
        return ""

    description_section = find_section("descripción", "descripcion", "objetivos")
    content_section = find_section("contenidos", "unidades temáticas", "unidades tematicas")
    evaluation_section = find_section("evaluación", "evaluacion")
    bibliography_section = find_section("bibliografía", "bibliografia")
    summary = clean_text(description_section or find_section("resultados de aprendizaje") or text[:1200])
    final_calculation = re.search(r"Nota\s+Final\s*=\s*(.+?)(?=\n\s*\n|\n\s*Seg[uú]n|\Z)", evaluation_section, re.IGNORECASE | re.DOTALL)
    grade_calculation = clean_text(final_calculation.group(1)) if final_calculation else None
    bibliography_section = re.split(r"\n\s*Elaborado por:", bibliography_section, maxsplit=1, flags=re.IGNORECASE)[0]

    def list_items(value):
        items, current = [], None
        for line in value.splitlines():
            line = line.strip()
            match = re.match(r"^(?:\d+\.|[-•▪·])\s*(.+)$", line)
            if match:
                if current: items.append(clean_text(current))
                current = match.group(1)
            elif current and line:
                current += " " + line
        if current: items.append(clean_text(current))
        return items

    contents = list_items(content_section)
    evaluations = list_items(evaluation_section)
    evaluations = [clean_text(re.split(r"\b(?:Los formatos|Esta asignatura|La nota final)\b", item, maxsplit=1, flags=re.IGNORECASE)[0]) for item in evaluations]
    evaluations = [item for item in evaluations if item]
    if not evaluations:
        evaluations = [clean_text(block) for block in re.split(r"\n\s*\n", evaluation_section)
                       if clean_text(block) and not re.match(r"\s*Nota\s+(?:Final|de\s+Presentaci[oó]n)", block, re.IGNORECASE)]
    bibliography = list_items(bibliography_section)
    description = clean_text(description_section or summary)
    return {"name": name, "code": code, "summary": summary[:3000], "description": description[:5000],
            "contents": contents, "evaluations": evaluations, "grade_calculation": grade_calculation,
            "bibliography": bibliography, "preview": clean_text(text[:500])}


def serialize(row):
    def json_list(value):
        result = value if isinstance(value, (list, dict)) else json.loads(value or "[]")
        return result if isinstance(result, list) else []
    return {
        "id": str(row["id"]), "owner": row["owner"], "name": row["name"], "code": row["code"],
        "description": row["description"], "sourceName": row["source_name"],
        "createdAt": row["created_at"].isoformat(), "extractedSummary": row["extracted_summary"], "preview": row["preview"],
        "contents": json_list(row["contents"]), "evaluations": json_list(row["evaluations"]),
        "gradeCalculation": row["grade_calculation"], "bibliography": json_list(row["bibliography"]),
    }


def enrich_course(connection, row):
    return row


def create_course(args):
    text = extract_text(args.source_path)
    inferred = infer_course(args.source_name, text)
    course_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()
    with connect() as connection:
        connection.execute("""
            INSERT INTO courses (id, owner, name, code, description, source_name, extracted_summary, preview, contents,
                                 evaluations, grade_calculation, bibliography, parser_version, created_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """, (course_id, args.owner, inferred["name"], inferred["code"], inferred["description"], args.source_name,
              inferred["summary"], inferred["preview"], Jsonb(inferred["contents"]), Jsonb(inferred["evaluations"]),
              inferred["grade_calculation"], Jsonb(inferred["bibliography"]), PARSER_VERSION, created_at))
        row = connection.execute("SELECT * FROM courses WHERE id = %s", (course_id,)).fetchone()
    print(json.dumps(serialize(row), ensure_ascii=False))


def list_courses(args):
    with connect() as connection:
        rows = [enrich_course(connection, row) for row in connection.execute("SELECT * FROM courses WHERE owner = %s ORDER BY created_at DESC", (args.owner,)).fetchall()]
    print(json.dumps([serialize(row) for row in rows], ensure_ascii=False))


def get_course(args):
    with connect() as connection:
        row = enrich_course(connection, connection.execute("SELECT * FROM courses WHERE id = %s AND owner = %s", (args.course_id, args.owner)).fetchone())
    print(json.dumps(serialize(row) if row else None, ensure_ascii=False))


def delete_course(args):
    with connect() as connection:
        row = connection.execute("SELECT id FROM courses WHERE id = %s AND owner = %s", (args.course_id, args.owner)).fetchone()
        if not row:
            print(json.dumps({"deleted": False}, ensure_ascii=False))
            return
        connection.execute("DELETE FROM courses WHERE id = %s AND owner = %s", (args.course_id, args.owner))
    print(json.dumps({"deleted": True}, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["create-course", "list-courses", "get-course", "delete-course"])
    parser.add_argument("--owner", required=True)
    parser.add_argument("--source-path")
    parser.add_argument("--source-name")
    parser.add_argument("--course-id")
    args = parser.parse_args()
    {"create-course": create_course, "list-courses": list_courses, "get-course": get_course, "delete-course": delete_course}[args.command](args)


if __name__ == "__main__":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        main()
    except Exception:
        print(json.dumps({"error": "No se pudo procesar el curso."}, ensure_ascii=False))
        sys.exit(1)
