import "server-only";
import { randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { existsSync, readFileSync } from "fs";
import path from "path";

/** Cuentas de docentes: `data/users.json` con contraseñas cifradas (scrypt). Se crean con `npm run create-user`. */
export const usernamePattern = /^[a-z0-9_.-]{1,64}$/;
const usersPath = path.join(process.cwd(), "data", "users.json");
const keyLength = 64;
const decoyHash = scryptSync("sin-usuario", randomBytes(16), keyLength);

type UserRecord = { salt: string; hash: string };

function loadUsers(): Record<string, UserRecord> {
  if (!existsSync(usersPath)) return {};
  try {
    const parsed = JSON.parse(readFileSync(usersPath, "utf-8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

/** Compara en tiempo constante, también cuando el usuario no existe (no revela qué cuentas hay). */
export function verifyCredentials(username: unknown, password: unknown): boolean {
  if (typeof username !== "string" || typeof password !== "string" || !usernamePattern.test(username) || password.length > 200) return false;
  const record = Object.hasOwn(loadUsers(), username) ? loadUsers()[username] : undefined;
  const salt = record ? Buffer.from(record.salt, "hex") : randomBytes(16);
  const expected = record ? Buffer.from(record.hash, "hex") : decoyHash;
  const received = scryptSync(password, salt, keyLength);
  return expected.length === received.length && timingSafeEqual(expected, received) && Boolean(record);
}
