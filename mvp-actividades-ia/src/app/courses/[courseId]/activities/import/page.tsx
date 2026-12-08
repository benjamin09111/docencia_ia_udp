import { notFound, redirect } from "next/navigation";
import { getSession } from "../../../../../lib/session";
import { ImportForm } from "../../../../../modules/activity-documents/ImportForm";
import { ActivityShell } from "../../../../../modules/shared/ActivityShell";
import type { WizardOptions } from "../../../../../modules/shared/activityTypes";
import { runActivityFlow } from "../../../../../modules/shared/server/activityFlow";

export default async function ImportActivityPage({ params }: { params: Promise<{ courseId: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const { courseId } = await params;
  const options = await runActivityFlow<WizardOptions>("wizard-options", session.username, { courseId });
  if (!options.ok) notFound();

  return <ActivityShell crumbs={[{ label: "Mis cursos", href: "/courses" }, { label: options.data.course.name, href: `/courses/${courseId}` },
    { label: "Importar" }]}>
    <span className="eyebrow">IMPORTAR ACTIVIDAD</span>
    <h1>Subir una prueba o actividad ya hecha</h1>
    <p>La IA ordena el texto de tu archivo sin reescribirlo. Después puedes editarla o reutilizarla.</p>
    <ImportForm options={options.data} />
  </ActivityShell>;
}
