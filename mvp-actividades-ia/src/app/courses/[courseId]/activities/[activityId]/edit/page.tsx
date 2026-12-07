import { notFound, redirect } from "next/navigation";
import { getSession } from "../../../../../../lib/session";
import { ActivityWizard } from "../../../../../../modules/activity-creation/ActivityWizard";
import { draftFromActivity } from "../../../../../../modules/activity-creation/wizardState";
import { ActivityShell } from "../../../../../../modules/shared/ActivityShell";
import type { StoredActivity, WizardOptions } from "../../../../../../modules/shared/activityTypes";
import { runActivityFlow } from "../../../../../../modules/shared/server/activityFlow";

export default async function EditActivityPage({ params }: { params: Promise<{ courseId: string; activityId: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const { courseId, activityId } = await params;
  const [activity, options] = await Promise.all([
    runActivityFlow<StoredActivity>("get", session.username, { activityId }),
    runActivityFlow<WizardOptions>("wizard-options", session.username, { courseId }),
  ]);
  if (!activity.ok || !options.ok || activity.data.courseId !== courseId) notFound();
  return <ActivityShell crumbs={[{ label: "Mis cursos", href: "/courses" }, { label: options.data.course.name, href: `/courses/${courseId}` },
    { label: activity.data.title, href: `/courses/${courseId}/activities/${activityId}` }, { label: "Editar" }]}>
    <span className="eyebrow">EDITAR ACTIVIDAD</span>
    <h1>{activity.data.title}</h1>
    <p>Los datos están precargados. Ajusta el wizard y guarda para regenerar esta actividad sin crear una copia.</p>
    <ActivityWizard options={options.data} activityId={activityId} initialDraft={draftFromActivity(activity.data)} />
  </ActivityShell>;
}
