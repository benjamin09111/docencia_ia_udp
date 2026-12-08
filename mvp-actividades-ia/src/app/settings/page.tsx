import { redirect } from "next/navigation";
import { getSession } from "../../lib/session";
import { LogoSettings } from "../../modules/activity-documents/LogoSettings";
import { ActivityShell } from "../../modules/shared/ActivityShell";
import type { LogoOptions } from "../../modules/shared/activityTypes";
import { runActivityFlow } from "../../modules/shared/server/activityFlow";

export default async function SettingsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const result = await runActivityFlow<LogoOptions>("logo-list", session.username);

  return <ActivityShell crumbs={[{ label: "Mis cursos", href: "/courses" }, { label: "Configuración" }]}>
    <span className="eyebrow">CONFIGURACIÓN</span>
    <h1>Logo de tus documentos</h1>
    <p>El que elijas aquí va en el encabezado de todos tus PDF y Word. Por defecto, el de la UDP.</p>
    {result.ok ? <LogoSettings options={result.data} /> : <p className="notice error">No se pudo cargar la configuración.</p>}
  </ActivityShell>;
}
