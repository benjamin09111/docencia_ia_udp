import { notFound, redirect } from "next/navigation";
import { getSession } from "../../../../../lib/session";
import { ActivityView } from "../../../../../modules/activity-documents/ActivityView";
import { ActivityShell } from "../../../../../modules/shared/ActivityShell";
import type { StoredActivity, WizardOptions } from "../../../../../modules/shared/activityTypes";
import { runActivityFlow } from "../../../../../modules/shared/server/activityFlow";

export default async function ActivityPage({ params }: { params: Promise<{ courseId: string; activityId: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const { courseId, activityId } = await params;
  const [activity, options] = await Promise.all([
    runActivityFlow<StoredActivity>("get", session.username, { activityId }),
    runActivityFlow<WizardOptions>("wizard-options", session.username, { courseId }),
  ]);
  if (!activity.ok || !options.ok || activity.data.courseId !== courseId) notFound();

  return <ActivityShell crumbs={[{ label: "Mis cursos", href: "/courses" }, { label: options.data.course.name, href: `/courses/${courseId}` },
    { label: activity.data.title }]}>
    <ActivityView activity={activity.data} />
  </ActivityShell>;
}
