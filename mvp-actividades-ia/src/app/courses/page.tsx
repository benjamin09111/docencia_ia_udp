import { redirect } from "next/navigation";
import { CourseTable } from "../../components/CourseTable";
import { UploadCourse } from "../../components/UploadCourse";
import { ExampleCourse } from "../../components/ExampleCourse";
import { FeedbackDialog } from "../../components/FeedbackDialog";
import { runCourseAgent } from "../../lib/agent";
import { getSession } from "../../lib/session";
import type { Course } from "../../types/course";
import { Bell, BookOpen, CircleHelp, Download, GraduationCap, Layers3, LockKeyhole, LogOut, Settings, UserCircle } from "lucide-react";
import "./courses.css";

export default async function CoursesPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  let courses: Course[] = [];
  try {
    courses = await runCourseAgent<Course[]>("list-courses", ["--owner", session.username]);
  } catch (error) {
    console.error("No fue posible cargar los cursos", error);
  }

  return <main className="app-shell courses-workspace min-h-screen">
    <header className="topbar course-topbar">
      <a className="brand" href="/courses"><span className="brand-mark" aria-hidden="true"><GraduationCap /></span><span>Act-IA</span></a>
      <div className="user-area"><FeedbackDialog /><button className="notification-button" aria-label="Notificaciones"><Bell /><i /></button><span className="topbar-divider" /><UserCircle className="profile-icon" aria-hidden="true" /><span>{session.username}</span><span className="profile-chevron">⌄</span><span className="topbar-divider" /><form action="/api/auth/logout" method="post"><button className="text-button logout-button"><LogOut />Salir</button></form></div>
    </header>
    <aside className="sidebar">
      <a className="nav-item active" href="/courses"><BookOpen className="nav-icon" aria-hidden="true" />Mis cursos</a>
      <span className="nav-item"><Layers3 className="nav-icon" aria-hidden="true" />Banco de actividades</span>
      <span className="nav-item nav-item-locked" aria-label="Tutorial bloqueado" title="Tutorial bloqueado"><CircleHelp className="nav-icon" aria-hidden="true" />Tutorial<LockKeyhole className="nav-lock" aria-hidden="true" /></span>
      <a className="nav-item" href="/settings"><Settings className="nav-icon" aria-hidden="true" />Configuración</a>
    </aside>
    <section className="content course-content">
      <header className="courses-page-header">
        <div className="courses-page-title"><h1>Mis cursos</h1><p>El programa del curso se usa como contexto para crear actividades.</p></div>
        <div className="courses-page-actions">
          <a className="button secondary template-link" href="/plantilla-curso.docx" download="plantilla-curso.docx"><Download aria-hidden="true" /> Descargar plantilla DOCX</a>
          <ExampleCourse />
          <UploadCourse />
        </div>
      </header>
      <CourseTable courses={courses} />
    </section>
  </main>;
}
