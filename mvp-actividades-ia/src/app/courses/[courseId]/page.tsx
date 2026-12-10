import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { runCourseAgent } from "../../../lib/agent";
import { getSession } from "../../../lib/session";
import type { Course } from "../../../types/course";
import { CourseActivitiesPanel } from "../../../modules/activity-documents/CourseActivitiesPanel";
import { Tabs } from "../../../components";
import { BibliographyPanel } from "../../../components/BibliographyPanel";

export default async function CoursePage({ params, searchParams }: {
  params: Promise<{ courseId: string }>;
  searchParams?: Promise<{ tab?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  const { courseId } = await params;
  const requestedTab = (await searchParams)?.tab;
  const tab = requestedTab === "activities" || requestedTab === "bibliography" || requestedTab === "past-evaluations" ? requestedTab : "general";
  const course = await runCourseAgent<Course | null>("get-course", ["--owner", session.username, "--course-id", courseId]).catch(() => null);
  if (!course) notFound();

  return <main className="detail-page">
    <header className="topbar"><div className="brand"><span className="brand-mark">A</span><span>Aula</span></div><Link className="text-button" href="/courses">Volver a mis cursos</Link></header>
    <section className="detail-content">
      <div className="breadcrumbs">Mis cursos <span>›</span> {course.name}</div>
      <div className="course-heading">
        <div><span className="eyebrow">CURSO</span><h1>{course.name}</h1>{course.code && <p className="course-code prominent">{course.code}</p>}</div>
        <Link className="button primary course-create-button" href={`/courses/${course.id}/activities/new`}>+ Actividad</Link>
      </div>
      <Tabs items={[
        { label: "General", href: `/courses/${course.id}`, active: tab === "general" },
        { label: "Actividades creadas", href: `/courses/${course.id}?tab=activities`, active: tab === "activities" },
        { label: "Bibliografía", href: `/courses/${course.id}?tab=bibliography`, active: tab === "bibliography" },
        { label: "Evaluaciones anteriores", href: `/courses/${course.id}?tab=past-evaluations`, active: tab === "past-evaluations" },
      ]} />
      {tab === "activities" ? <CourseActivitiesPanel courseId={course.id} owner={session.username} /> : tab === "bibliography" ? <BibliographyPanel title="Bibliografía" description="Archivos PDF complementarios para el curso." emptyMessage="Aún no hay archivos de bibliografía." /> : tab === "past-evaluations" ? <BibliographyPanel title="Evaluaciones anteriores" description="Pruebas anteriores en PDF que podrán servir de referencia para el agente." emptyMessage="Aún no hay evaluaciones anteriores." /> : <div className="course-sections">
        <article className="info-card"><div className="section-title"><span className="section-number">01</span><div><h2>Descripción del curso</h2><p>Propósito y objetivos extraídos del programa.</p></div></div><p>{course.description ?? course.extractedSummary}</p></article>
        <article className="info-card"><div className="section-title"><span className="section-number">02</span><div><h2>Contenidos</h2><p>Temas que el agente utilizará para proponer actividades.</p></div></div><List items={course.contents} empty="No se identificaron contenidos enumerados." /></article>
        <article className="info-card"><div className="section-title"><span className="section-number">03</span><div><h2>Evaluaciones y notas</h2><p>Instrumentos y componentes de evaluación.</p></div></div><List items={course.evaluations} empty="No se identificaron evaluaciones enumeradas." /></article>
        <article className="info-card calculation-card"><div className="section-title"><span className="section-number">04</span><div><h2>Cálculo de la nota final</h2><p>Fórmula encontrada en el documento.</p></div></div><div className="formula">{course.gradeCalculation ?? "No se identificó una fórmula de cálculo."}</div></article>
        <article className="info-card"><div className="section-title"><span className="section-number">05</span><div><h2>Bibliografía recomendada</h2><p>Referencias incluidas en el programa del curso.</p></div></div><List items={course.bibliography} empty="No se identificó bibliografía enumerada." /></article>
        <article className="info-card muted-card"><h2>Documento fuente</h2><p>Este contexto fue extraído de <strong>{course.sourceName}</strong>.</p><p className="source-note">La edición de descripción, documentos complementarios y el wizard de actividades se habilitarán sobre este curso.</p><Link className="button secondary" href={`/courses/${course.id}/activities/new`}>Crear actividad</Link></article>
      </div>}
    </section>
  </main>;
}

function List({ items, empty }: { items: string[]; empty: string }) {
  return items.length ? <ol className="detail-list">{items.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ol> : <p className="empty-copy">{empty}</p>;
}
