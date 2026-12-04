// Shell-command analysis for the Tribunal firewall hook (necro-firewall.mjs, R15.13).
//
// The hook is a write firewall. A shell command is blocked only when a protected path is the
// target of a mutation, or when it writes the tribunal-log branch. Reads (cat, ls, grep,
// node --test, git log/show/fetch/diff) are allowed. This is best effort: it parses the
// command text and cannot see paths built at run time (variables, globs that expand to a
// protected path, targets piped into xargs). CI protected-paths is the enforcing layer.
import { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const LOG_BRANCH = "tribunal-log";
const MAX_DEPTH = 4;

// ---------------------------------------------------------------------------------------
// Tokenizer: splits on ; && || | & ( ) and newlines, handles quotes, escapes, redirections,
// heredocs and command substitution. Substitutions are returned in `nested` for recursion.

function skipHeredocs(src, i, queue) {
  for (const { delim, strip } of queue.splice(0)) {
    while (i < src.length) {
      let end = src.indexOf("\n", i);
      if (end < 0) end = src.length;
      let line = src.slice(i, end);
      if (strip) line = line.replace(/^\t+/, "");
      i = end + 1;
      if (line === delim) break;
    }
  }
  return i;
}

export function parseShell(src) {
  const segments = [];
  const nested = [];
  const heredocs = [];
  let seg = { words: [], writes: [], inputs: [] };
  let cur = null;
  let pending = null; // "write" | "input" | "heredoc" | "heredoc-strip"
  const n = src.length;

  const endWord = () => {
    if (cur === null) return;
    if (pending === "write") seg.writes.push(cur);
    else if (pending === "input") seg.inputs.push(cur);
    else if (pending) heredocs.push({ delim: cur, strip: pending === "heredoc-strip" });
    else seg.words.push(cur);
    pending = null;
    cur = null;
  };
  const endSeg = () => {
    endWord();
    pending = null;
    if (seg.words.length || seg.writes.length || seg.inputs.length) segments.push(seg);
    seg = { words: [], writes: [], inputs: [] };
  };
  const captureParen = (start) => {
    let depth = 1;
    let j = start;
    while (j < n && depth) {
      const c = src[j];
      if (c === "\\") j++;
      else if (c === "(") depth++;
      else if (c === ")") depth--;
      j++;
    }
    nested.push(src.slice(start, depth ? j : j - 1));
    return j;
  };
  const captureTick = (start) => {
    const k = src.indexOf("`", start);
    const e = k < 0 ? n : k;
    nested.push(src.slice(start, e));
    return e + 1;
  };
  const add = (s) => {
    cur = (cur ?? "") + s;
  };
  const fdPrefix = () => {
    if (cur !== null && /^\d+$/.test(cur)) cur = null;
    else endWord();
  };

  let i = 0;
  while (i < n) {
    const c = src[i];
    const d = src[i + 1];
    if (c === "\\") {
      if (d !== "\n") add(d ?? "");
      i += 2;
    } else if (c === "'") {
      const j = src.indexOf("'", i + 1);
      const e = j < 0 ? n : j;
      add(src.slice(i + 1, e));
      i = e + 1;
    } else if (c === '"') {
      let j = i + 1;
      let s = "";
      while (j < n && src[j] !== '"') {
        if (src[j] === "\\" && j + 1 < n) {
          s += src[j + 1];
          j += 2;
        } else if (src[j] === "$" && src[j + 1] === "(") {
          const k = captureParen(j + 2);
          s += src.slice(j, k);
          j = k;
        } else if (src[j] === "`") {
          const k = captureTick(j + 1);
          s += src.slice(j, k);
          j = k;
        } else s += src[j++];
      }
      add(s);
      i = j + 1;
    } else if (c === "`") {
      const k = captureTick(i + 1);
      add(src.slice(i, k));
      i = k;
    } else if (c === "$" && d === "(") {
      const k = captureParen(i + 2);
      add(src.slice(i, k));
      i = k;
    } else if ((c === "<" || c === ">") && d === "(") {
      endWord();
      i = captureParen(i + 2);
    } else if (c === "#" && cur === null) {
      while (i < n && src[i] !== "\n") i++;
    } else if (c === "\n") {
      endSeg();
      i = heredocs.length ? skipHeredocs(src, i + 1, heredocs) : i + 1;
    } else if (c === ";" || c === "(" || c === ")") {
      endSeg();
      i++;
    } else if (c === "|") {
      endSeg();
      i += d === "|" || d === "&" ? 2 : 1;
    } else if (c === "&" && d === ">") {
      endWord();
      i += src[i + 2] === ">" ? 3 : 2;
      pending = "write";
    } else if (c === "&") {
      endSeg();
      i += d === "&" ? 2 : 1;
    } else if (c === ">") {
      fdPrefix();
      let j = i + 1;
      if (src[j] === ">" || src[j] === "|") j++;
      else if (src[j] === "&") {
        j++;
        const m = /^\s*(\d+|-)(?=[\s;|&<>()]|$)/.exec(src.slice(j));
        if (m) {
          i = j + m[0].length;
          continue;
        }
      }
      pending = "write";
      i = j;
    } else if (c === "<") {
      fdPrefix();
      if (src.startsWith("<<<", i)) {
        pending = "input";
        i += 3;
      } else if (d === "<") {
        pending = src[i + 2] === "-" ? "heredoc-strip" : "heredoc";
        i += pending === "heredoc" ? 2 : 3;
      } else if (d === ">") {
        pending = "write";
        i += 2;
      } else if (d === "&") {
        const m = /^<&\s*(\d+|-)/.exec(src.slice(i));
        i += m ? m[0].length : 2;
      } else {
        pending = "input";
        i++;
      }
    } else if (/\s/.test(c)) {
      endWord();
      i++;
    } else {
      add(c);
      i++;
    }
  }
  endSeg();
  return { segments, nested };
}

// ---------------------------------------------------------------------------------------
// Per-command rules.

const KEYWORDS = new Set(["{", "}", "!", "if", "then", "else", "elif", "fi", "do", "done"]);
const KEYWORDS2 = new Set(["while", "until", "time", "coproc"]);
const WRAPPERS = new Set(["sudo", "doas", "command", "exec", "nohup", "nice", "builtin", "stdbuf"]);
const ANY_TARGET = new Set([
  "rm",
  "rmdir",
  "unlink",
  "truncate",
  "touch",
  "mkdir",
  "chmod",
  "chown",
  "chgrp",
  "shred",
  "mv",
  "tee",
  "mkfifo",
  "mknod",
]);
const DEST_TARGET = new Set(["cp", "rsync", "install", "ln", "scp"]);
const SHELLS = new Set(["sh", "bash", "zsh", "dash", "ksh", "fish"]);
const JS_RUNTIMES = new Set(["node", "nodejs", "bun", "deno"]);
const branchArg = (a) => a.toLowerCase().includes(LOG_BRANCH);

function operands(args) {
  const out = [];
  let opts = true;
  for (const a of args) {
    if (opts && a === "--") opts = false;
    else if (!opts || !a.startsWith("-") || a === "-") out.push(a);
  }
  return out;
}

function makeCtx(cwd, areaOf, depth) {
  // Area of a word that may be a path, or of the value of a --flag=value word.
  const area = (w, base = cwd) => {
    if (w.startsWith("-")) {
      const eq = w.indexOf("=");
      return eq > 0 ? areaOf(w.slice(eq + 1), base) : null;
    }
    return areaOf(w, base);
  };
  const first = (ws, base) => {
    for (const w of ws) {
      const a = area(w, base);
      if (a) return [a, w];
    }
    return null;
  };
  return { cwd, areaOf, depth, area, first };
}

const touches = (verb, hit) => hit && `${verb} ${hit[0]} (${JSON.stringify(hit[1].slice(0, 120))})`;

function patchTargets(text) {
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    let m = /^diff --git a\/(\S+) b\/(\S+)/.exec(line);
    if (m) out.push(m[1], m[2]);
    else if ((m = /^(?:\+\+\+|---) (\S+)/.exec(line)) && m[1] !== "/dev/null") {
      out.push(m[1], m[1].replace(/^[ab]\//, ""));
    } else if ((m = /^(?:rename|copy) (?:from|to) (\S+)/.exec(line))) out.push(m[1]);
  }
  return out;
}

function patchReason(ctx, files, extraWords, base) {
  const hit = ctx.first(extraWords, base);
  if (hit) return touches("patches", hit);
  if (!files.length) return "applies a patch whose targets the hook cannot see (stdin)";
  for (const f of files) {
    let text;
    try {
      text = readFileSync(path.resolve(base, f), "utf8");
    } catch {
      return `applies a patch file it cannot read (${JSON.stringify(f.slice(0, 120))})`;
    }
    const t = ctx.first(patchTargets(text), base);
    if (t) return touches("patches", t);
  }
  return null;
}

function gitReason(ctx, args, inputs) {
  let base = ctx.cwd;
  let i = 0;
  while (i < args.length && args[i].startsWith("-")) {
    const a = args[i];
    if (a === "-C" || a === "--work-tree" || a === "--git-dir" || a === "-c") {
      if (a !== "-c" && a !== "--git-dir" && args[i + 1]) base = path.resolve(base, args[i + 1]);
      i += 2;
    } else {
      if (a.startsWith("--work-tree=")) base = path.resolve(base, a.slice(12));
      i++;
    }
  }
  const sub = args[i];
  const rest = args.slice(i + 1);
  const ops = operands(rest);
  switch (sub) {
    case "push":
      if (rest.some(branchArg)) return `pushes the frozen branch ${LOG_BRANCH}`;
      if (rest.includes("--mirror") || rest.includes("--all")) {
        return `pushes every branch, which can include the frozen branch ${LOG_BRANCH}`;
      }
      return null;
    case "update-ref":
      return rest.some(branchArg) ? `updates the frozen branch ${LOG_BRANCH}` : null;
    case "branch": {
      const mutating = rest.some((a) =>
        /^-(-delete|-force|-move|-copy|[a-zA-Z]*[dDfmMcC])/.test(a),
      );
      return mutating && rest.some(branchArg) ? `rewrites the frozen branch ${LOG_BRANCH}` : null;
    }
    case "checkout":
    case "restore":
    case "rm":
    case "mv":
    case "clean":
      return touches(`git ${sub} on`, ctx.first(ops, base));
    case "apply":
    case "am": {
      const readOnly = ["--check", "--stat", "--numstat", "--summary"];
      if (rest.some((a) => readOnly.includes(a)) && !rest.includes("--apply")) return null;
      return patchReason(ctx, [...ops, ...inputs], rest.filter((a) => a.startsWith("--directory=")), base);
    }
    default:
      return null;
  }
}

function patchCmdReason(ctx, args, inputs) {
  if (args.some((a) => a === "--dry-run" || a === "-C" || a === "--check")) return null;
  const files = [...inputs];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "-i" && args[i + 1]) files.push(args[++i]);
    else if (args[i].startsWith("--input=")) files.push(args[i].slice(8));
  }
  const ops = operands(args.filter((a, i) => args[i - 1] !== "-i"));
  // First operand is the file to patch, second the patch file.
  if (ops[1]) files.push(ops[1]);
  const outputs = args.filter((a) => a.startsWith("--output=") || a.startsWith("-o"));
  return patchReason(ctx, files, [...ops.slice(0, 1), ...outputs.map((o) => o.replace(/^-o/, "-o="))], ctx.cwd);
}

// Script bodies passed to node -e, python -c, perl -e, ruby -e.
const LIT = String.raw`(['"\x60])([^'"\x60]*)\1`;
const WRITE_CALL = new RegExp(
  String.raw`\b(?:writeFile|appendFile|createWriteStream|truncate|unlink|rmdir|rm|mkdir|utimes|chmod|chown|write_text|write_bytes|makedirs|remove|rmtree|touch)(?:Sync)?\s*\(\s*(${LIT.replace("\\1", "\\2")})?`,
  "g",
);
const COPY_CALL =
  /\b(?:copyFile|cp|rename|symlink|link|copy|copy2|copyfile|copytree|move|replace|cpSync|renameSync|copyFileSync)\s*\(/;
const OPEN_WRITE = new RegExp(
  String.raw`\bopen(?:Sync)?\s*\(\s*([^,)]*?)\s*,\s*['"][rbt]*[wax+][rwabxt+]*['"]`,
  "g",
);
const PATH_METHOD = new RegExp(
  String.raw`Path\(\s*${LIT}\s*\)\s*\.\s*(?:write_text|write_bytes|unlink|mkdir|touch|rename|replace|rmdir|chmod|open)\b`,
  "g",
);
const PROCESS_CALL = /\b(?:exec|execSync|execFile|execFileSync|spawn|spawnSync|system|popen|run|call|check_call|check_output|Popen)\s*\(/;

function scriptReason(ctx, script) {
  const literals = [...script.matchAll(new RegExp(LIT, "g"))].map((m) => m[2]);
  const anyProtected = ctx.first(literals);
  if (!anyProtected) {
    if (!PROCESS_CALL.test(script)) return null;
  }
  let unresolved = false;
  for (const m of script.matchAll(WRITE_CALL)) {
    if (m[3] === undefined) unresolved = true;
    else if (ctx.area(m[3])) return touches("script writes", [ctx.area(m[3]), m[3]]);
  }
  for (const m of script.matchAll(OPEN_WRITE)) {
    const lit = /^(['"\x60])([^'"\x60]*)\1$/.exec(m[1]);
    if (!lit) unresolved = true;
    else if (ctx.area(lit[2])) return touches("script writes", [ctx.area(lit[2]), lit[2]]);
  }
  for (const m of script.matchAll(PATH_METHOD)) {
    if (ctx.area(m[2])) return touches("script writes", [ctx.area(m[2]), m[2]]);
  }
  if (COPY_CALL.test(script)) unresolved = true;
  if (unresolved && anyProtected) return touches("script may write", anyProtected);
  if (PROCESS_CALL.test(script) && ctx.depth < MAX_DEPTH) {
    for (const lit of literals) {
      if (!/\s/.test(lit)) continue;
      const r = shellWriteReason(lit, ctx.cwd, ctx.areaOf, ctx.depth + 1);
      if (r) return `script runs a command that ${r}`;
    }
  }
  return null;
}

function scriptArg(cmd, args) {
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (JS_RUNTIMES.has(cmd)) {
      if (["-e", "--eval", "-p", "--print", "eval"].includes(a)) return args[i + 1];
      if (a.startsWith("--eval=") || a.startsWith("--print=")) return a.slice(a.indexOf("=") + 1);
    } else if (/^python[\d.]*$/.test(cmd)) {
      if (a === "-c") return args[i + 1];
      if (/^-[a-zA-Z]*c$/.test(a)) return args[i + 1];
    } else if (cmd === "perl" || cmd === "ruby") {
      if (/^-[a-zA-Z]*[eE]$/.test(a)) return args[i + 1];
    }
    if (!a.startsWith("-")) return null;
  }
  return null;
}

function stripPrefixes(words) {
  const w = [...words];
  for (;;) {
    if (!w.length) return w;
    const b = path.basename(w[0]);
    if (KEYWORDS.has(w[0]) || KEYWORDS2.has(w[0])) w.shift();
    else if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w[0])) w.shift();
    else if (WRAPPERS.has(b) || b === "env" || b === "timeout" || b === "npx" || b === "xargs") {
      w.shift();
      const valued = b === "xargs" ? /^-[IdnLPsEa]$/ : b === "sudo" ? /^-[ugCDhpRT]$/ : /^-[nuSs]$/;
      while (w.length && (w[0].startsWith("-") || (b === "env" && w[0].includes("=")))) {
        if (valued.test(w.shift()) && w.length) w.shift();
      }
      if (b === "timeout" && w.length) w.shift();
    } else return w;
  }
}

function segmentReason(ctx, seg, state) {
  const redirect = ctx.first(seg.writes);
  if (redirect) return touches("redirects output into", redirect);
  const w = stripPrefixes(seg.words);
  if (!w.length) return null;
  const cmd = path.basename(w[0]).toLowerCase();
  const args = w.slice(1);
  const ops = operands(args);

  if (cmd === "cd" || cmd === "pushd") {
    const to = ops[0] ?? os.homedir();
    if (to !== "-") state.cwd = path.resolve(state.cwd, to);
    return null;
  }
  if (ANY_TARGET.has(cmd)) return touches(`${cmd} on`, ctx.first(args));
  if (DEST_TARGET.has(cmd)) {
    const tIdx = args.findIndex((a) => a === "-t" || a === "--target-directory");
    const tOpt = args.find((a) => a.startsWith("--target-directory="));
    const dest = tIdx >= 0 ? args[tIdx + 1] : tOpt ? tOpt.slice(19) : ops.length > 1 ? ops.at(-1) : null;
    return dest ? touches(`${cmd} into`, ctx.first([dest])) : null;
  }
  if (cmd === "dd") {
    const of = args.find((a) => a.startsWith("of="));
    return of ? touches("dd into", ctx.first([of.slice(3)])) : null;
  }
  if (cmd === "sed" || cmd === "gsed") {
    const inPlace = args.some((a) => /^-[a-zA-Z]*i/.test(a) || a.startsWith("--in-place"));
    return inPlace ? touches("sed -i on", ctx.first(ops)) : null;
  }
  if (cmd === "perl") {
    const inPlace = args.some((a) => /^-[a-hj-zA-HJ-LN-Z]*i/.test(a));
    if (inPlace) {
      const r = touches("perl -i on", ctx.first(ops));
      if (r) return r;
    }
  }
  if ((cmd === "prettier" && args.some((a) => a === "--write" || a === "-w")) ||
      (cmd === "eslint" && args.some((a) => a === "--fix"))) {
    return touches(`${cmd} rewrites`, ctx.first(ops));
  }
  if (cmd === "git") return gitReason(ctx, args, seg.inputs);
  if (cmd === "patch") return patchCmdReason(ctx, args, seg.inputs);
  if (cmd === "find") {
    const starts = [];
    for (const a of args) {
      if (a.startsWith("-") || a === "(" || a === "!") break;
      starts.push(a);
    }
    const hit = ctx.first(starts.length ? starts : ["."]);
    if (!hit) return null;
    if (args.includes("-delete")) return touches("find -delete on", hit);
    const x = args.findIndex((a) => ["-exec", "-execdir", "-ok", "-okdir"].includes(a));
    if (x >= 0) {
      let end = args.findIndex((a, k) => k > x && (a === ";" || a === "+"));
      if (end < 0) end = args.length;
      const sub = args.slice(x + 1, end).map((a) => (a === "{}" ? hit[1] : a));
      return segmentReason(ctx, { words: sub, writes: [], inputs: [] }, { ...state });
    }
    return null;
  }
  if (SHELLS.has(cmd) || cmd === "eval") {
    let body = null;
    if (cmd === "eval") body = args.join(" ");
    else {
      const c = args.findIndex((a) => /^-[a-zA-Z]*c[a-zA-Z]*$/.test(a));
      if (c >= 0) body = args[c + 1] ?? null;
    }
    if (body && ctx.depth < MAX_DEPTH) return shellWriteReason(body, state.cwd, ctx.areaOf, ctx.depth + 1);
    return null;
  }
  const script = scriptArg(cmd, args);
  if (script) return scriptReason(ctx, script);
  return null;
}

/**
 * Reason string when the shell command mutates a protected path or the tribunal-log branch,
 * otherwise null. `areaOf(word, cwd)` returns the protected area a path falls in, or null.
 */
export function shellWriteReason(command, cwd, areaOf, depth = 0) {
  const { segments, nested } = parseShell(command);
  const state = { cwd };
  for (const seg of segments) {
    const r = segmentReason(makeCtx(state.cwd, areaOf, depth), seg, state);
    if (r) return r;
  }
  if (depth < MAX_DEPTH) {
    for (const inner of nested) {
      const r = shellWriteReason(inner, cwd, areaOf, depth + 1);
      if (r) return r;
    }
  }
  return null;
}
