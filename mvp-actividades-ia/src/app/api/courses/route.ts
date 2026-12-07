import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { runCourseAgent } from "../../../lib/agent";
import { getSession } from "../../../lib/session";
import type { Course } from "../../../types/course";

export const runtime = "nodejs";

const maxFileSize = 20 * 1024 * 1024;

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const file = (await request.formData()).get("file");
  const extension = file instanceof File ? path.extname(file.name).toLowerCase() : "";
  if (!(file instanceof File) || ![".pdf", ".docx"].includes(extension) || file.size > maxFileSize) {
    return NextResponse.json({ error: "Selecciona un PDF o DOCX de hasta 20 MB." }, { status: 400 });
  }
  const fileBytes = Buffer.from(await file.arrayBuffer());
  const hasExpectedSignature = extension === ".pdf" ? fileBytes.subarray(0, 5).toString() === "%PDF-" : fileBytes.subarray(0, 2).toString() === "PK";
  if (!hasExpectedSignature) return NextResponse.json({ error: "El archivo no corresponde a un PDF o DOCX válido." }, { status: 400 });

  const uploadDirectory = path.join(process.cwd(), "data", "uploads", session.username);
  const storedPath = path.join(uploadDirectory, `${randomUUID()}${extension}`);
  try {
    await mkdir(uploadDirectory, { recursive: true });
    await writeFile(storedPath, fileBytes);
    const course = await runCourseAgent<Course>("create-course", ["--owner", session.username, "--source-path", storedPath, "--source-name", file.name]);
    return NextResponse.json({ course }, { status: 201 });
  } catch (error) {
    console.error("No fue posible crear el curso", error);
    return NextResponse.json({ error: "No se pudo procesar la solicitud en este momento." }, { status: 500 });
  } finally {
    // El archivo solo se necesita durante la extracción; la persistencia queda en Supabase.
    await unlink(storedPath).catch(() => undefined);
  }
}
