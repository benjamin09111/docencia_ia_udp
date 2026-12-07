import { notFound, redirect } from "next/navigation";
import { getSession } from "../../../../../lib/session";
import { ActivityWizard } from "../../../../../modules/activity-creation/ActivityWizard";
import { ActivityShell } from "../../../../../modules/shared/ActivityShell";
import type { WizardOptions } from "../../../../../modules/shared/activityTypes";
import { runActivityFlow } from "../../../../../modules/shared/server/activityFlow";

export default async function NewActivityPage({ params }: { params: Promise<{ courseId: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const { courseId } = await params;
  const options = await runActivityFlow<WizardOptions>("wizard-options", session.username, { courseId });
  if (!options.ok) notFound();
  const course = options.data.course;

  return <ActivityShell crumbs={[{ label: "Mis cursos", href: "/courses" }, { label: course.name, href: `/courses/${course.id}` },
    { label: "Actividades", href: `/courses/${course.id}/activities` }, { label: "Nueva" }]}>
    <span className="eyebrow">NUEVA ACTIVIDAD</span>
    <h1>Crear actividad con agentes</h1>
    <p>Define cada parámetro. Los agentes generan una propuesta que debe ser revisada y aprobada
      por la persona responsable antes de publicarse o aplicarse. El Agente de Actividades diseña
      la actividad y el Agente de Rúbricas construye su rúbrica.</p>
    <ActivityWizard options={options.data} />
  </ActivityShell>;
}
