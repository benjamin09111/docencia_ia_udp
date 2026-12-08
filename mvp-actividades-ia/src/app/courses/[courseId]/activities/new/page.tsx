import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "../../../../../lib/session";
import { ActivityWizard } from "../../../../../modules/activity-creation/ActivityWizard";
import { ActivityShell } from "../../../../../modules/shared/ActivityShell";
import type { StyleOptions, WizardOptions } from "../../../../../modules/shared/activityTypes";
import { runActivityFlow } from "../../../../../modules/shared/server/activityFlow";

export default async function NewActivityPage({ params }: { params: Promise<{ courseId: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const { courseId } = await params;
  const options = await runActivityFlow<WizardOptions>("wizard-options", session.username, { courseId });
  if (!options.ok) notFound();
  const course = options.data.course;
  const style = await runActivityFlow<StyleOptions>("style-get", session.username);
  const usesStyle = style.ok && Boolean(style.data.guide?.activa);

  return <ActivityShell crumbs={[{ label: "Mis cursos", href: "/courses" }, { label: course.name, href: `/courses/${course.id}` },
    { label: "Actividades", href: `/courses/${course.id}/activities` }, { label: "Nueva" }]}>
    <span className="eyebrow">NUEVA ACTIVIDAD</span>
    <h1>Crear actividad con agentes</h1>
    <p>Define cada parámetro. Los agentes generan una propuesta que debe ser revisada y aprobada
      por la persona responsable antes de publicarse o aplicarse. El Agente de Actividades diseña
      la actividad y el Agente de Rúbricas construye su rúbrica.</p>
    {usesStyle && <p className="type-hint">Se usará tu guía de estilo. Puedes cambiarla o apagarla en <Link href="/my-agent">Mi agente</Link>.</p>}
    <ActivityWizard options={options.data} />
  </ActivityShell>;
}
