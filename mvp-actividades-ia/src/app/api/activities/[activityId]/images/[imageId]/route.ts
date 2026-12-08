import { runActivityFlow } from "../../../../../../modules/shared/server/activityFlow";
import { errorResponse, flowResponse, guardRequest, isUuid } from "../../../../../../modules/shared/server/requestGuards";

export const runtime = "nodejs";

/** Entrega la imagen solo a su dueño: el navegador nunca recibe enlaces ni claves del almacén. */
export async function GET(request: Request, { params }: { params: Promise<{ activityId: string; imageId: string }> }) {
  const guard = await guardRequest(request, { mutation: false });
  if (guard.error) return guard.error;
  const { activityId, imageId } = await params;
  if (!isUuid(activityId) || !isUuid(imageId)) return errorResponse(404, "Imagen no encontrada");
  const result = await runActivityFlow<{ contentType: string; data: string }>("get-image", guard.owner, { activityId, imageId });
  if (!result.ok) return flowResponse(result);
  if (!["image/png", "image/jpeg"].includes(result.data.contentType)) return errorResponse(404, "Imagen no encontrada");
  return new Response(Buffer.from(result.data.data, "base64"), {
    // El identificador nunca cambia de contenido: el navegador puede guardarla (solo para este usuario).
    headers: { "Content-Type": result.data.contentType, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" },
  });
}
