#!/usr/bin/env node
import { run } from "./run.js";

/** Reads stdin only when piped, with a short timeout so hooks never hang. */
function readStdin(): Promise<string> {
  if (process.stdin.isTTY) return Promise.resolve("");
  return new Promise((resolveText) => {
    const chunks: Buffer[] = [];
    const timer = setTimeout(() => resolveText(Buffer.concat(chunks).toString("utf8")), 200);
    process.stdin.on("data", (c: Buffer) => chunks.push(c));
    process.stdin.on("end", () => {
      clearTimeout(timer);
      resolveText(Buffer.concat(chunks).toString("utf8"));
    });
    process.stdin.on("error", () => {
      clearTimeout(timer);
      resolveText("");
    });
  });
}

const code = await run(process.argv.slice(2), {
  cwd: process.cwd(),
  out: (line) => process.stdout.write(`${line}\n`),
  err: (line) => process.stderr.write(`${line}\n`),
  today: () => new Date().toISOString().slice(0, 10),
  readStdin,
});
process.exit(code);
