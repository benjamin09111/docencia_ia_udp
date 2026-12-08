import { redirect } from "next/navigation";
import { getSession } from "../../lib/session";
import { StyleEditor } from "../../modules/activity-documents/StyleEditor";
import { StyleLearnForm } from "../../modules/activity-documents/StyleLearnForm";
import { ActivityShell } from "../../modules/shared/ActivityShell";
import type { StyleOptions } from "../../modules/shared/activityTypes";
import { runActivityFlow } from "../../modules/shared/server/activityFlow";

export default async function MyAgentPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const result = await runActivityFlow<StyleOptions>("style-get", session.username);

  return <ActivityShell crumbs={[{ label: "Mis cursos", href: "/courses" }, { label: "Mi agente" }]}>
    <span className="eyebrow">MI AGENTE</span>
    <h1>Que escriba como tú</h1>
    <p>Muéstrale pruebas que hayas hecho. Saca una guía de estilo que puedes leer y corregir, y la usa al crear actividades nuevas.</p>
    {!result.ok ? <p className="notice error">No se pudo cargar tu agente.</p> : <>
      {result.data.guide && <StyleEditor key={result.data.guide.actualizada} guide={result.data.guide} limits={result.data.limits} />}
      <StyleLearnForm options={result.data} />
    </>}
  </ActivityShell>;
}
