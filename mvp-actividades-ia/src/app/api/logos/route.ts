import { runActivityFlow } from "../../../modules/shared/server/activityFlow";
import { errorResponse, flowResponse, guardRequest, readJson } from "../../../modules/shared/server/requestGuards";

export const runtime = "nodejs";

const maxFileSize = 8 * 1024 * 1024;

/** Sube un logo propio y lo deja en uso. El formato real lo revisa el proceso de Python. */
export async function POST(request: Request) {
  const guard = await guardRequest(request, { mutation: true });
  if (guard.error) return guard.error;
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data")) {
    return errorResponse(415, "Formato de solicitud no soportado");
  }
  const tooBig = "El logo debe pesar como máximo 8 MB.";
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (!declared || declared > maxFileSize + 64_000) return errorResponse(413, tooBig);
  const file = (await request.formData().catch(() => null))?.get("file");
  if (!(file instanceof File) || file.size === 0) return errorResponse(400, "Selecciona una imagen.");
  if (file.size > maxFileSize) return errorResponse(413, tooBig);
  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  return flowResponse(await runActivityFlow("logo-add", guard.owner, { data, filename: file.name }), 201);
}

/** Elige el logo de todos los documentos del docente. */
export async function PUT(request: Request) {
  const guard = await guardRequest(request, { mutation: true });
  if (guard.error) return guard.error;
  const parsed = await readJson(request, 2_000);
  if ("error" in parsed) return parsed.error;
  return flowResponse(await runActivityFlow("logo-select", guard.owner, { logoId: parsed.body.logoId }));
}
