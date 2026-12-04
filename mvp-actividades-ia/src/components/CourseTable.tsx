"use client";

import Link from "next/link";
import { useState } from "react";
import type { Course } from "../types/course";

export function CourseTable({ courses }: { courses: Course[] }) {
  const [deletingId, setDeletingId] = useState("");

  async function deleteCourse(course: Course) {
    if (!window.confirm(`¿Eliminar el curso "${course.name}" y su PDF?`)) return;
    setDeletingId(course.id);
    const response = await fetch(`/api/courses/${course.id}`, { method: "DELETE" });
    if (response.ok) window.location.reload();
    setDeletingId("");
  }

  if (!courses.length) return <section className="empty-state"><h2>Aún no hay cursos</h2><p>Comienza subiendo el PDF de un curso para construir su contexto.</p></section>;
  return <section className="table-panel">
    <div className="table-heading"><h2>Cursos creados</h2><span>{courses.length} total</span></div>
    <table><thead><tr><th>Curso</th><th>Documento base</th><th>Creado</th><th /></tr></thead>
      <tbody>{courses.map((course) => <tr key={course.id}>
        <td><strong>{course.name}</strong>{course.code && <span className="course-code">{course.code}</span>}</td>
        <td>{course.sourceName}</td><td>{new Intl.DateTimeFormat("es-CL", { dateStyle: "medium" }).format(new Date(course.createdAt))}</td>
        <td className="row-actions"><Link className="table-link" href={`/courses/${course.id}`}>Abrir <span>›</span></Link><button className="delete-button" onClick={() => deleteCourse(course)} disabled={deletingId === course.id}>{deletingId === course.id ? "Eliminando…" : "Eliminar"}</button></td>
      </tr>)}</tbody>
    </table>
  </section>;
}
