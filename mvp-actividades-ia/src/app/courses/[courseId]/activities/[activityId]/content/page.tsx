import { notFound, redirect } from "next/navigation";
import { getSession } from "../../../../../../lib/session";
import { ContentEditor } from "../../../../../../modules/activity-documents/ContentEditor";
import { ActivityShell } from "../../../../../../modules/shared/ActivityShell";
import type { StoredActivity, WizardOptions } from "../../../../../../modules/shared/activityTypes";
import { runActivityFlow } from "../../../../../../modules/shared/server/activityFlow";

export default async function EditContentPage({ params }: { params: Promise<{ courseId: string; activityId: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const { courseId, activityId } = await params;
  const [activity, options] = await Promise.all([
    runActivityFlow<StoredActivity>("get", session.username, { activityId }),
    runActivityFlow<WizardOptions>("wizard-options", session.username, { courseId }),
  ]);
  if (!activity.ok || !options.ok || activity.data.courseId !== courseId || !activity.data.document.entregable) notFound();
  const { document } = activity.data;
  const viewUrl = `/courses/${courseId}/activities/${activityId}`;

  return <ActivityShell crumbs={[{ label: "Mis cursos", href: "/courses" }, { label: options.data.course.name, href: `/courses/${courseId}` },
    { label: activity.data.title, href: viewUrl }, { label: "Editar contenido" }]}>
    <span className="eyebrow">EDITAR CONTENIDO</span>
    <h1>{activity.data.title}</h1>
    <p>Corrige el texto a mano. No usa IA ni cambia la rúbrica; al guardar se valida de nuevo.</p>
    <ContentEditor activity={{ ...activity.data, document: { ...document, entregable: document.entregable! } }} />
  </ActivityShell>;
}
