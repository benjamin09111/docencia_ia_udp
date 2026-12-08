import { runActivityFlow } from "../../../../../modules/shared/server/activityFlow";
import { errorResponse, flowResponse, guardRequest, isUuid } from "../../../../../modules/shared/server/requestGuards";

export const runtime = "nodejs";

const maxFileSize = 8 * 1024 * 1024;

/** Sube una imagen a la actividad. El formato real, el tamaño y los metadatos los revisa el proceso de Python. */
export async function POST(request: Request, { params }: { params: Promise<{ activityId: string }> }) {
  const guard = await guardRequest(request, { mutation: true });
  if (guard.error) return guard.error;
  const { activityId } = await params;
  if (!isUuid(activityId)) return errorResponse(404, "Actividad no encontrada");
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data")) {
    return errorResponse(415, "Formato de solicitud no soportado");
  }
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (!declared || declared > maxFileSize + 64_000) return errorResponse(413, "La imagen debe pesar como máximo 8 MB.");
  const file = (await request.formData().catch(() => null))?.get("file");
  if (!(file instanceof File) || file.size === 0) return errorResponse(400, "Selecciona una imagen.");
  if (file.size > maxFileSize) return errorResponse(413, "La imagen debe pesar como máximo 8 MB.");
  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  return flowResponse(await runActivityFlow("add-image", guard.owner, { activityId, data }), 201);
}
