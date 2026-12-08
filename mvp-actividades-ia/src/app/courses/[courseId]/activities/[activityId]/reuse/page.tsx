import { notFound, redirect } from "next/navigation";
import { getSession } from "../../../../../../lib/session";
import { ReuseForm } from "../../../../../../modules/activity-documents/ReuseForm";
import { ActivityShell } from "../../../../../../modules/shared/ActivityShell";
import type { ReuseOptions } from "../../../../../../modules/shared/activityTypes";
import { runActivityFlow } from "../../../../../../modules/shared/server/activityFlow";

export default async function ReuseActivityPage({ params }: { params: Promise<{ courseId: string; activityId: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const { courseId, activityId } = await params;
  const result = await runActivityFlow<ReuseOptions>("reuse-options", session.username, { activityId });
  if (!result.ok || result.data.source.courseId !== courseId) notFound();
  const { source, courses } = result.data;
  const courseName = courses.find((course) => course.id === courseId)?.name ?? "Curso";

  return <ActivityShell crumbs={[{ label: "Mis cursos", href: "/courses" }, { label: courseName, href: `/courses/${courseId}` },
    { label: source.title, href: `/courses/${courseId}/activities/${activityId}` }, { label: "Reutilizar" }]}>
    <span className="eyebrow">REUTILIZAR · {source.tipo.toUpperCase()}</span>
    <h1>{source.title}</h1>
    <p>Se crea una actividad nueva. La original no se modifica.</p>
    <ReuseForm options={result.data} />
  </ActivityShell>;
}
