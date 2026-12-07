// Crea o actualiza la cuenta de un docente: node scripts/create-user.mjs <usuario> <contraseña>
// Las contraseñas se guardan cifradas (scrypt) en data/users.json, que no se versiona.
import { randomBytes, scryptSync } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [username, password] = process.argv.slice(2);
const minimum = process.env.ALLOW_SHORT_PASSWORD === "1" ? 6 : 8;
if (!username || !password) {
  console.error("Uso: node scripts/create-user.mjs <usuario> <contraseña>");
  process.exit(1);
}
if (!/^[a-z0-9_.-]{1,64}$/.test(username)) {
  console.error("El usuario solo admite minúsculas, números, punto, guion y guion bajo (máx. 64).");
  process.exit(1);
}
if (password.length < minimum || password.length > 200) {
  console.error(`La contraseña debe tener entre ${minimum} y 200 caracteres.`);
  process.exit(1);
}

const file = path.join(process.cwd(), "data", "users.json");
mkdirSync(path.dirname(file), { recursive: true });
const users = existsSync(file) ? JSON.parse(readFileSync(file, "utf-8")) : {};
const salt = randomBytes(16);
users[username] = { salt: salt.toString("hex"), hash: scryptSync(password, salt, 64).toString("hex") };
writeFileSync(file, JSON.stringify(users, null, 2));
console.log(`Cuenta «${username}» guardada. Cuentas registradas: ${Object.keys(users).length}.`);
