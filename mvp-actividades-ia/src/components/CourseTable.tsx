"use client";

import Link from "next/link";
import { useState } from "react";
import type { Course } from "../types/course";
import { BookOpen, CalendarDays, FileText, ExternalLink, Trash2 } from "lucide-react";

export function CourseTable({ courses }: { courses: Course[] }) {
  const [deletingId, setDeletingId] = useState("");

  async function deleteCourse(course: Course) {
    if (!window.confirm(`¿Eliminar el curso "${course.name}" y su PDF?`)) return;
    setDeletingId(course.id);
    const response = await fetch(`/api/courses/${course.id}`, { method: "DELETE" });
    if (response.ok) window.location.reload();
    setDeletingId("");
  }

  if (!courses.length) return <section className="empty-state"><h2>Aún no hay cursos</h2><p>Usa «Crear curso» para subir el programa en PDF o DOCX y construir su contexto.</p></section>;
  return <section className="table-panel courses-table-card">
    <div className="table-heading"><h2><BookOpen aria-hidden="true" />Cursos creados</h2><span className="course-count">{courses.length} total</span></div>
    <div className="course-table-scroll"><table><thead><tr><th>Curso</th><th>Documento base</th><th>Creado</th><th /></tr></thead>
      <tbody>{courses.map((course) => <tr key={course.id}>
        <td><div className="course-name-cell"><div><strong>{course.name}</strong>{course.code && <span className="course-code">{course.code}</span>}</div></div></td>
        <td><span className="document-icon" aria-hidden="true"><FileText /></span>{course.sourceName}</td><td><CalendarDays className="calendar-icon" aria-hidden="true" />{new Intl.DateTimeFormat("es-CL", { dateStyle: "medium" }).format(new Date(course.createdAt))}</td>
        <td className="row-actions"><Link className="table-link" href={`/courses/${course.id}`}><ExternalLink aria-hidden="true" />Abrir</Link><button className="delete-button" onClick={() => deleteCourse(course)} disabled={deletingId === course.id}><Trash2 aria-hidden="true" />{deletingId === course.id ? "Eliminando…" : "Eliminar"}</button></td>
      </tr>)}</tbody>
    </table></div>
  </section>;
}
