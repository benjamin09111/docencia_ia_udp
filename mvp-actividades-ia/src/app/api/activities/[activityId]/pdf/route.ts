import { runActivityFlow } from "../../../../../modules/shared/server/activityFlow";
import { errorResponse, flowResponse, guardRequest, isUuid } from "../../../../../modules/shared/server/requestGuards";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ activityId: string }> }) {
  const guard = await guardRequest(request, { mutation: false });
  if (guard.error) return guard.error;
  const { activityId } = await params;
  if (!isUuid(activityId)) return errorResponse(404, "Actividad no encontrada");
  const result = await runActivityFlow<{ filename: string; pdf: string }>("export-pdf", guard.owner, { activityId });
  if (!result.ok) return flowResponse(result);
  const filename = /^[a-z0-9-]+\.pdf$/.test(result.data.filename) ? result.data.filename : "actividad.pdf";
  return new Response(Buffer.from(result.data.pdf, "base64"), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
