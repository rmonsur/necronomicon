/** Child-process runner for `haunt`. Always an argument array, never a shell string (R14.11). */
import { spawn } from "node:child_process";

export interface RunResult {
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

export interface RunOptions {
  cwd: string;
  timeoutMs: number;
  env?: Readonly<Record<string, string>>;
}

export type RunFn = (cmd: string, args: readonly string[], opts: RunOptions) => Promise<RunResult>;

const MAX_CAPTURE = 32 * 1024 * 1024;

export const runProcess: RunFn = (cmd, args, opts) =>
  new Promise((resolve) => {
    const child = spawn(cmd, [...args], {
      cwd: opts.cwd,
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0", ...opts.env },
    });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const append = (current: string, chunk: Buffer): string =>
      current.length > MAX_CAPTURE ? current : current + chunk.toString("utf8");
    child.stdout.on("data", (c: Buffer) => (stdout = append(stdout, c)));
    child.stderr.on("data", (c: Buffer) => (stderr = append(stderr, c)));
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, opts.timeoutMs);
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({ code: null, stdout, stderr: `${stderr}${error.message}`, timedOut });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr, timedOut });
    });
  });
