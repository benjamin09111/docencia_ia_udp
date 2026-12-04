import { execFile } from "child_process";
import path from "path";
import { promisify } from "util";

const execute = promisify(execFile);
const appRoot = process.cwd();
const scriptPath = path.join(appRoot, "agents", "course_agent.py");
const databasePath = path.join(appRoot, "data", "activities.db");

export async function runCourseAgent<T>(command: string, args: string[] = []) {
  const { stdout } = await execute("python", [scriptPath, command, "--database", databasePath, ...args], {
    timeout: 20_000,
    maxBuffer: 2_000_000,
    windowsHide: true,
  });
  return JSON.parse(stdout) as T;
}
