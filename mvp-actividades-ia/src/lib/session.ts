import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

const cookieName = "activities_session";
const sessionSecret = process.env.SESSION_SECRET ?? "solo-para-desarrollo-local";

function signature(value: string) {
  return createHmac("sha256", sessionSecret).update(value).digest("base64url");
}

export function createSessionToken(username: string) {
  const payload = Buffer.from(JSON.stringify({ username, exp: Date.now() + 1_800_000 })).toString("base64url");
  return `${payload}.${signature(payload)}`;
}

export function verifySessionToken(token?: string) {
  if (!token) return null;
  const [payload, receivedSignature] = token.split(".");
  if (!payload || !receivedSignature) return null;

  const expectedSignature = signature(payload);
  const expected = Buffer.from(expectedSignature);
  const received = Buffer.from(receivedSignature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString()) as { username?: string; exp?: number };
    return typeof session.username === "string" && /^[a-z0-9_.-]{1,64}$/.test(session.username) && typeof session.exp === "number" && session.exp > Date.now()
      ? { username: session.username, exp: session.exp }
      : null;
  } catch {
    return null;
  }
}

export async function getSession() {
  return verifySessionToken((await cookies()).get(cookieName)?.value);
}

export const sessionCookie = {
  name: cookieName,
  options: {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 1_800,
  },
};
