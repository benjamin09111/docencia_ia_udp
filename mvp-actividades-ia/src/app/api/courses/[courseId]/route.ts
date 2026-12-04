import { NextResponse } from "next/server";
import { runCourseAgent } from "../../../../lib/agent";
import { getSession } from "../../../../lib/session";

export const runtime = "nodejs";

export async function DELETE(_request: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { courseId } = await params;
  try {
    const result = await runCourseAgent<{ deleted: boolean }>("delete-course", ["--owner", session.username, "--course-id", courseId]);
    if (!result.deleted) return NextResponse.json({ error: "Curso no encontrado" }, { status: 404 });
    return NextResponse.json(result);
  } catch (error) {
    console.error("No fue posible eliminar el curso", error);
    return NextResponse.json({ error: "No se pudo eliminar el curso en este momento." }, { status: 500 });
  }
}
