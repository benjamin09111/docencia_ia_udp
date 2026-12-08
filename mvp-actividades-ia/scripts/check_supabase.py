"""Comprueba que DATABASE_URL apunta a un Supabase con la migración aplicada."""
import os
import sys

import psycopg


def main():
    url = os.environ.get("DATABASE_URL", "").strip()
    if not url:
        print("Falta DATABASE_URL. Configúrala en .env.local antes de ejecutar esta comprobación.")
        return 1
    with psycopg.connect(url) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """SELECT table_name FROM information_schema.tables
                   WHERE table_schema = 'public'
                   AND table_name IN ('courses', 'course_documents', 'activities', 'ai_usage', 'activity_images', 'teacher_style', 'teacher_logos', 'teacher_settings')
                   ORDER BY table_name"""
            )
            tables = [row[0] for row in cursor.fetchall()]
    expected = {"courses", "course_documents", "activities", "ai_usage", "activity_images", "teacher_style", "teacher_logos", "teacher_settings"}
    missing = expected.difference(tables)
    if missing:
        print(f"Faltan tablas de Supabase: {', '.join(sorted(missing))}")
        return 1
    print("Conexión Supabase OK; esquema de actividades disponible.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
