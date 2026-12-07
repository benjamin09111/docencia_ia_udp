import { redirect } from "next/navigation";
import { CourseTable } from "../../components/CourseTable";
import { UploadCourse } from "../../components/UploadCourse";
import { runCourseAgent } from "../../lib/agent";
import { getSession } from "../../lib/session";
import type { Course } from "../../types/course";

export default async function CoursesPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  let courses: Course[] = [];
  try {
    courses = await runCourseAgent<Course[]>("list-courses", ["--owner", session.username]);
  } catch (error) {
    console.error("No fue posible cargar los cursos", error);
  }

  return <main className="app-shell">
    <header className="topbar">
      <div className="brand"><span className="brand-mark">A</span><span>Aula</span></div>
      <div className="user-area"><span>{session.username}</span><form action="/api/auth/logout" method="post"><button className="text-button">Salir</button></form></div>
    </header>
    <aside className="sidebar">
      <p className="workspace-label">ESPACIO DE TRABAJO</p>
      <a className="nav-item active" href="/courses">Mis cursos</a>
      <span className="nav-item muted">Banco de actividades</span>
      <span className="nav-item muted">Configuración</span>
    </aside>
    <section className="content">
      <div className="breadcrumbs">Inicio <span>›</span> Mis cursos</div>
      <div className="page-heading"><div><span className="eyebrow">MATERIAL DOCENTE</span><h1>Mis cursos</h1><p>El programa del curso se usa como contexto para crear actividades.</p></div><a className="button secondary template-link" href="/plantilla-curso.docx" download="plantilla-curso.docx">Descargar plantilla DOCX</a></div>
      <UploadCourse />
      <CourseTable courses={courses} />
    </section>
  </main>;
}
