#!/usr/bin/env node
// Tribunal firewall hook (spec 15, R15.13). Registered as a Kiro v1 PreToolUse command hook.
// Kiro passes the tool call as JSON on stdin: { hook_event_name, cwd, session_id, tool_name,
// tool_input }. Exit 2 blocks the tool call and sends stderr to the agent; exit 0 allows it.
//
// It is a write firewall and a guardrail, not a sandbox. File-write tools are blocked when any
// location string in tool_input is protected. Shell tools (tool_input.command) are blocked
// only when a protected path is the target of a mutation, or the tribunal-log branch is
// written; reads are allowed (firewall-shell.mjs). It cannot see paths built at run time by a
// shell (variables, globs, xargs). The enforcing layer is .github/scripts/protected-paths.mjs.
//
// Owner bypass: the repository owner edits tribunal/ and .github/ legitimately. Set
// NECRO_OWNER_OVERRIDE=1 explicitly in the environment that launches Kiro. Never set it in
// an agent's (necro-raiser, necro-adversary) environment.
import { existsSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { shellWriteReason } from "./firewall-shell.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, "..", "..", "..");

// Matched against a repo-relative, lower-cased, forward-slash path.
const PROTECTED = [
  [/^tribunal(\/|$)/, "tribunal/**"],
  [/^\.github(\/|$)/, ".github/**"],
  [/^scripts\/build-dropins\.mjs$/, "scripts/build-dropins.mjs"],
  [/^\.kiro\/necronomicon\/conformance(\/|$)/, ".kiro/necronomicon/conformance/**"],
  [/^examples\/[^/]+\/modern(\/|$)/, "examples/*/modern/**"],
  [/^examples\/[^/]+\/dropin(\/|$)/, "examples/*/dropin/**"],
];
const LOG_BRANCH = "tribunal-log";
// Keys that hold file content, not locations. Everything else in tool_input is scanned.
const CONTENT_KEYS = new Set([
  "content",
  "contents",
  "text",
  "file_text",
  "new_str",
  "old_str",
  "newstr",
  "oldstr",
  "new_string",
  "old_string",
  "body",
]);

function realish(p) {
  // Resolve symlinks on the longest existing ancestor so a symlink cannot hide a target.
  let head = p;
  const tail = [];
  while (!existsSync(head)) {
    const up = path.dirname(head);
    if (up === head) return p;
    tail.unshift(path.basename(head));
    head = up;
  }
  try {
    return path.join(realpathSync(head), ...tail);
  } catch {
    return p;
  }
}

/** Repo-relative normalised form of a candidate path, or null when it is outside the repo. */
export function toRepoRelative(candidate, cwd = ROOT, root = ROOT) {
  let c = candidate.replace(/^file:\/\//i, "").replace(/\\/g, "/");
  if (c === "" || c.includes("\0")) return null;
  const base = path.isAbsolute(cwd) ? cwd : root;
  const abs = realish(path.resolve(base, c));
  const rel = path.relative(realish(root), abs).replace(/\\/g, "/");
  if (rel === ".." || rel.startsWith("../") || path.isAbsolute(rel)) return null;
  return rel.toLowerCase();
}

/** Name of the protected area a path falls in, or null. */
export function protectedArea(candidate, cwd, root) {
  const rel = toRepoRelative(candidate, cwd, root);
  if (rel === null) return null;
  for (const [re, name] of PROTECTED) if (re.test(rel)) return name;
  return null;
}

function* strings(value, key = "") {
  if (typeof value === "string") {
    if (!CONTENT_KEYS.has(key.toLowerCase())) yield value;
  } else if (Array.isArray(value)) {
    for (const v of value) yield* strings(v, key);
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) yield* strings(v, k);
  }
}

// Kiro's file-write tool also has a string `command` (the edit mode: create, str_replace,
// insert, append), so a string `command` alone does not make a call a shell call.
const WRITE_MODES = new Set(["create", "str_replace", "strreplace", "insert", "append"]);

function isShellCommand(toolName, command) {
  if (typeof command !== "string") return false;
  if (typeof toolName === "string" && /write|edit|replace/i.test(toolName)) return false;
  return !WRITE_MODES.has(command.trim().toLowerCase());
}

/** Returns a reason string when the tool call must be blocked, otherwise null. */
export function check(payload, root = ROOT) {
  const cwd = typeof payload.cwd === "string" ? payload.cwd : root;
  const input = payload.tool_input;
  if (input && typeof input === "object" && isShellCommand(payload.tool_name, input.command)) {
    const dir = ["cwd", "working_dir", "workingDirectory", "directory"]
      .map((k) => input[k])
      .find((v) => typeof v === "string" && v !== "");
    const base = path.resolve(path.isAbsolute(cwd) ? cwd : root, dir ?? ".");
    return shellWriteReason(input.command, base, (w, at) => protectedArea(w, at, root));
  }
  for (const s of strings(payload.tool_input)) {
    if (s.toLowerCase().includes(LOG_BRANCH)) {
      return `references the frozen branch ${LOG_BRANCH}`;
    }
    // The whole string is a path, or a shell command made of path-like words.
    const words = new Set([s, ...s.split(/[\s'"`;&|<>()=,:{}]+/)]);
    for (const w of words) {
      const area = protectedArea(w, cwd, root);
      if (area) return `touches ${area} (${JSON.stringify(w.slice(0, 120))})`;
    }
  }
  return null;
}

function readStdin(limit = 1_000_000, timeoutMs = 3000) {
  return new Promise((resolve) => {
    let data = "";
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      process.stdin.removeAllListeners();
      process.stdin.pause();
      resolve(data);
    };
    const timer = setTimeout(finish, timeoutMs);
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (d) => {
      data += d;
      if (data.length > limit) finish();
    });
    process.stdin.on("end", finish);
    process.stdin.on("error", finish);
  });
}

async function main() {
  if (process.env.NECRO_OWNER_OVERRIDE === "1") {
    process.stderr.write("necro-firewall: NECRO_OWNER_OVERRIDE=1, allowing.\n");
    return 0;
  }
  const raw = await readStdin();
  let payload;
  try {
    payload = JSON.parse(raw);
    if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
      throw new Error("payload is not a JSON object");
    }
  } catch (e) {
    process.stderr.write(
      `necro-firewall: could not read the hook payload (${e.message}); allowing. The CI check protected-paths still applies.\n`,
    );
    return 0;
  }
  const reason = check(payload);
  if (reason) {
    process.stderr.write(
      `necro-firewall: blocked. Tool ${payload.tool_name ?? "?"} ${reason}. ` +
        "Agents must not edit judges, CI, frozen rewrites or the tribunal-log branch " +
        "(.kiro/steering/tribunal-firewall.md). The owner can set NECRO_OWNER_OVERRIDE=1.\n",
    );
    return 2;
  }
  return 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => process.exit(code));
}
