import { notFound, redirect } from "next/navigation";
import { getSession } from "../../../../../../lib/session";
import { RubricRegenerate } from "../../../../../../modules/activity-creation/RubricRegenerate";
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
  const { rubricParams } = activity.data;
  if (!rubricParams) redirect(`/courses/${courseId}/activities/${activityId}`);

  return <ActivityShell crumbs={[{ label: "Mis cursos", href: "/courses" }, { label: options.data.course.name, href: `/courses/${courseId}` },
    { label: activity.data.title, href: `/courses/${courseId}/activities/${activityId}` }, { label: "Editar rúbrica" }]}>
    <span className="eyebrow">EDITAR RÚBRICA</span>
    <h1>{activity.data.title}</h1>
    <p>Ajusta los parámetros y el Agente de Rúbricas generará una nueva rúbrica para esta actividad. La actividad se mantiene igual.</p>
    <RubricRegenerate activity={{ ...activity.data, rubricParams }} limits={options.data.limits} suggested={options.data.suggestedDiscounts} />
  </ActivityShell>;
}
