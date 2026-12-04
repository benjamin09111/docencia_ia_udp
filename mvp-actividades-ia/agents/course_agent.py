import argparse
import json
import zipfile
from xml.etree import ElementTree
import re
import sqlite3
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

from pypdf import PdfReader

PARSER_VERSION = 4


def connect(database_path: str):
    Path(database_path).parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(database_path)
    connection.row_factory = sqlite3.Row
    connection.execute("""
        CREATE TABLE IF NOT EXISTS courses (
            id TEXT PRIMARY KEY,
            owner TEXT NOT NULL,
            name TEXT NOT NULL,
            code TEXT,
            description TEXT,
            source_name TEXT NOT NULL,
            source_path TEXT NOT NULL,
            extracted_summary TEXT NOT NULL,
            preview TEXT NOT NULL,
            contents TEXT,
            evaluations TEXT,
            grade_calculation TEXT,
            bibliography TEXT,
            parser_version INTEGER DEFAULT 3,
            created_at TEXT NOT NULL
        )
    """)
    columns = {row[1] for row in connection.execute("PRAGMA table_info(courses)").fetchall()}
    for name in ("contents", "evaluations", "grade_calculation", "bibliography", "parser_version"):
        if name not in columns:
            connection.execute(f"ALTER TABLE courses ADD COLUMN {name} TEXT")
    connection.execute("""
        CREATE TABLE IF NOT EXISTS course_documents (
            id TEXT PRIMARY KEY,
            course_id TEXT NOT NULL,
            name TEXT NOT NULL,
            path TEXT NOT NULL,
            content_type TEXT NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY(course_id) REFERENCES courses(id)
        )
    """)
    return connection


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
        try:
            result = json.loads(value or "[]")
            return result if isinstance(result, list) else []
        except json.JSONDecodeError:
            return []
    return {
        "id": row["id"], "owner": row["owner"], "name": row["name"], "code": row["code"],
        "description": row["description"], "sourceName": row["source_name"],
        "createdAt": row["created_at"], "extractedSummary": row["extracted_summary"], "preview": row["preview"],
        "contents": json_list(row["contents"]), "evaluations": json_list(row["evaluations"]),
        "gradeCalculation": row["grade_calculation"], "bibliography": json_list(row["bibliography"]),
    }


def enrich_course(connection, row):
    has_contents = False
    if row and row["contents"]:
        try:
            has_contents = bool(json.loads(row["contents"]))
        except json.JSONDecodeError:
            has_contents = False
    needs_enrich = row and int(row["parser_version"] or 0) < PARSER_VERSION
    if row and needs_enrich and row["source_path"]:
        inferred = infer_course(row["source_name"], extract_text(row["source_path"]))
        connection.execute("""UPDATE courses SET name = ?, code = ?, description = ?, extracted_summary = ?, contents = ?, evaluations = ?, grade_calculation = ?, bibliography = ?, parser_version = ? WHERE id = ?""",
                          (inferred["name"], inferred["code"], inferred["description"], inferred["summary"], json.dumps(inferred["contents"], ensure_ascii=False),
                           json.dumps(inferred["evaluations"], ensure_ascii=False), inferred["grade_calculation"], json.dumps(inferred["bibliography"], ensure_ascii=False), PARSER_VERSION, row["id"]))
        row = connection.execute("SELECT * FROM courses WHERE id = ?", (row["id"],)).fetchone()
    return row


def create_course(args):
    text = extract_text(args.source_path)
    inferred = infer_course(args.source_name, text)
    course_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()
    with connect(args.database) as connection:
        connection.execute("""
            INSERT INTO courses (id, owner, name, code, description, source_name, source_path, extracted_summary, preview, contents, evaluations, grade_calculation, bibliography, parser_version, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (course_id, args.owner, inferred["name"], inferred["code"], inferred["description"], args.source_name, args.source_path,
              inferred["summary"], inferred["preview"], json.dumps(inferred["contents"], ensure_ascii=False), json.dumps(inferred["evaluations"], ensure_ascii=False),
              inferred["grade_calculation"], json.dumps(inferred["bibliography"], ensure_ascii=False), PARSER_VERSION, created_at))
        row = connection.execute("SELECT * FROM courses WHERE id = ?", (course_id,)).fetchone()
    print(json.dumps(serialize(row), ensure_ascii=False))


def list_courses(args):
    with connect(args.database) as connection:
        rows = [enrich_course(connection, row) for row in connection.execute("SELECT * FROM courses WHERE owner = ? ORDER BY created_at DESC", (args.owner,)).fetchall()]
    print(json.dumps([serialize(row) for row in rows], ensure_ascii=False))


def get_course(args):
    with connect(args.database) as connection:
        row = enrich_course(connection, connection.execute("SELECT * FROM courses WHERE id = ? AND owner = ?", (args.course_id, args.owner)).fetchone())
    print(json.dumps(serialize(row) if row else None, ensure_ascii=False))


def delete_course(args):
    with connect(args.database) as connection:
        row = connection.execute("SELECT source_path FROM courses WHERE id = ? AND owner = ?", (args.course_id, args.owner)).fetchone()
        if not row:
            print(json.dumps({"deleted": False}, ensure_ascii=False))
            return
        connection.execute("DELETE FROM course_documents WHERE course_id = ?", (args.course_id,))
        connection.execute("DELETE FROM courses WHERE id = ? AND owner = ?", (args.course_id, args.owner))
    source_path = Path(row["source_path"])
    if source_path.is_file():
        source_path.unlink()
    print(json.dumps({"deleted": True}, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["create-course", "list-courses", "get-course", "delete-course"])
    parser.add_argument("--database", required=True)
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
    except Exception as error:
        print(json.dumps({"error": str(error)}, ensure_ascii=False))
        sys.exit(1)
