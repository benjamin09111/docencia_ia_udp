import { NextResponse } from "next/server";
import { createSessionToken, sessionCookie } from "../../../../lib/session";
import { usernamePattern, verifyCredentials } from "../../../../lib/users";

// Freno a la fuerza bruta (proceso único): 6 fallos por usuario cada 15 minutos.
const windowMs = 15 * 60_000;
const maxFailures = 6;
const failures = new Map<string, number[]>();

function recentFailures(key: string) {
  const recent = (failures.get(key) ?? []).filter((time) => Date.now() - time < windowMs);
  failures.set(key, recent);
  return recent;
}

export async function POST(request: Request) {
  const formData = await request.formData();
  const username = formData.get("username");
  const password = formData.get("password");
  const key = typeof username === "string" ? username.slice(0, 64) : "";
  if (recentFailures(key).length >= maxFailures) {
    return NextResponse.json({ error: "Demasiados intentos. Espera unos minutos." }, { status: 429 });
  }
  if (typeof username !== "string" || !usernamePattern.test(username) || !verifyCredentials(username, password)) {
    failures.set(key, [...recentFailures(key), Date.now()]);
    return NextResponse.json({ error: "Credenciales inválidas" }, { status: 401 });
  }
  failures.delete(key);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(sessionCookie.name, createSessionToken(username), sessionCookie.options);
  return response;
}
