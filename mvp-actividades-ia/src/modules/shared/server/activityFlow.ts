import "server-only";
import { spawn } from "child_process";
import path from "path";

export type FlowCommand = "wizard-options" | "generate" | "list" | "get" | "update" | "regenerate-rubric" | "delete" | "export-pdf";
export type FlowErrorCode = "validation" | "not_found" | "out_of_scope" | "agent_failed" | "internal";
export type FlowResult<T> = { ok: true; data: T } | { ok: false; code: FlowErrorCode; message: string };

const appRoot = process.cwd();
const scriptPath = path.join(appRoot, "agents", "activity_flow.py");
const databasePath = path.join(appRoot, "data", "activities.db");
const timeouts: Partial<Record<FlowCommand, number>> = { generate: 240_000, "regenerate-rubric": 150_000, "export-pdf": 30_000 };
const maxOutputBytes = 8_000_000;

// Solo estas variables llegan al proceso de agentes (nunca SESSION_SECRET ni otras credenciales).
const forwardedEnv = ["PATH", "Path", "SYSTEMROOT", "SystemRoot", "TEMP", "TMP", "HOME", "USERPROFILE", "APPDATA",
  "LOCALAPPDATA", "OPENROUTER_API_KEY", "ACTIVITY_AGENT_MODEL", "RUBRIC_AGENT_MODEL", "FALLBACK_AGENT_MODEL", "AGENT_TIMEOUT_SECONDS",
  "ACTIVITY_REVIEW", "REVIEW_AGENT_MODEL", "ACTIVITY_DAILY_LIMIT"];

function agentEnv() {
  const env: Record<string, string> = { PYTHONIOENCODING: "utf-8", PYTHONDONTWRITEBYTECODE: "1" };
  for (const key of forwardedEnv) {
    const value = process.env[key];
    if (value) env[key] = value;
  }
  return env as unknown as NodeJS.ProcessEnv;
}

const internalError: FlowResult<never> = { ok: false, code: "internal", message: "No se pudo procesar la solicitud en este momento." };

/** Ejecuta el orquestador Python enviando el payload por stdin (sin shell ni argumentos con datos del usuario). */
export function runActivityFlow<T>(command: FlowCommand, owner: string, payload: Record<string, unknown> = {}): Promise<FlowResult<T>> {
  return new Promise((resolve) => {
    const child = spawn(process.env.PYTHON_BIN || "python", [scriptPath, "--database", databasePath], {
      env: agentEnv(), windowsHide: true, timeout: timeouts[command] ?? 15_000,
    });
    const chunks: Buffer[] = [];
    let size = 0;
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxOutputBytes) child.kill();
      else chunks.push(chunk);
    });
    child.stderr.on("data", (chunk: Buffer) => { stderr = (stderr + chunk.toString("utf8")).slice(-8000); });
    child.on("error", (error) => { console.error("[activity-flow] no se pudo iniciar Python", error); resolve(internalError); });
    child.on("close", (code) => {
      if (stderr.trim()) console.info(`[activity-flow:${command}]`, stderr.trim());
      try {
        const result = JSON.parse(Buffer.concat(chunks).toString("utf8")) as FlowResult<T>;
        if (typeof result?.ok !== "boolean") throw new Error("Respuesta sin formato");
        resolve(result);
      } catch (error) {
        console.error(`[activity-flow:${command}] salida inválida (código ${code})`, error);
        resolve(internalError);
      }
    });
    child.stdin.on("error", () => undefined);
    child.stdin.end(JSON.stringify({ ...payload, command, owner }));
  });
}
