/** POST JSON a una ruta de la actividad, con el mensaje seguro del servidor cuando falla. */
export async function postActivity<T>(activityId: string, path: string, body: Record<string, unknown>): Promise<{ data: T } | { error: string }> {
  const response = await fetch(`/api/activities/${activityId}/${path}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  }).catch(() => null);
  const result = await response?.json().catch(() => ({}));
  if (response?.ok) return { data: result as T };
  return { error: typeof result?.error === "string" ? result.error : "No se pudo completar la solicitud." };
}
