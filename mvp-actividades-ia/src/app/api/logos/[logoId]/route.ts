import { runActivityFlow } from "../../../../modules/shared/server/activityFlow";
import { errorResponse, flowResponse, guardRequest, isUuid } from "../../../../modules/shared/server/requestGuards";

export const runtime = "nodejs";

type Context = { params: Promise<{ logoId: string }> };

/** Logo de la plataforma (identificador corto) o propio (UUID); los propios, solo para su dueño. */
export async function GET(request: Request, { params }: Context) {
  const guard = await guardRequest(request, { mutation: false });
  if (guard.error) return guard.error;
  const { logoId } = await params;
  if (!isUuid(logoId) && !/^[a-z]{2,20}$/.test(logoId)) return errorResponse(404, "Logo no encontrado");
  const result = await runActivityFlow<{ contentType: string; data: string }>("logo-get", guard.owner, { logoId });
  if (!result.ok) return flowResponse(result);
  if (!["image/png", "image/jpeg"].includes(result.data.contentType)) return errorResponse(404, "Logo no encontrado");
  return new Response(Buffer.from(result.data.data, "base64"), {
    headers: { "Content-Type": result.data.contentType, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" },
  });
}

export async function DELETE(request: Request, { params }: Context) {
  const guard = await guardRequest(request, { mutation: true });
  if (guard.error) return guard.error;
  const { logoId } = await params;
  if (!isUuid(logoId)) return errorResponse(404, "Logo no encontrado");
  return flowResponse(await runActivityFlow("logo-delete", guard.owner, { logoId }));
}
