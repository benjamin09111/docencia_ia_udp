import { NextResponse } from "next/server";
import { createSessionToken, sessionCookie } from "../../../../lib/session";

export async function POST(request: Request) {
  const formData = await request.formData();
  const username = formData.get("username");
  const password = formData.get("password");
  if (username !== "bmorales" || password !== "udp2026") {
    return NextResponse.json({ error: "Credenciales inválidas" }, { status: 401 });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(sessionCookie.name, createSessionToken("bmorales"), sessionCookie.options);
  return response;
}
