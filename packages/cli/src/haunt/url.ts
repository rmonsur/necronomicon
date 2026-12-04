/** Strict GitHub target parsing for `haunt` (spec 14, R14.11). Nothing else is accepted. */

export interface HauntTarget {
  owner: string;
  repo: string;
  /** Branch, tag or commit to clone. `undefined` means the default branch. */
  ref: string | undefined;
  /** Canonical clone URL, rebuilt from the validated parts. */
  cloneUrl: string;
}

export type ParseResult = { ok: true; value: HauntTarget } | { ok: false; error: string };

const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const REPO = /^[A-Za-z0-9._-]{1,100}$/;
/** Refs may contain `/` (release/1.x) but never `..`, a leading `-`, whitespace or git specials. */
const REF_SEGMENT = /^[A-Za-z0-9._+@-]+$/;
const HINT = "use https://github.com/<owner>/<repo>[/tree/<ref>]";

function reject(error: string): ParseResult {
  return { ok: false, error: `${error}; ${HINT}` };
}

function hasUnsafeCharacter(text: string): boolean {
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code <= 0x20 || code === 0x7f) return true;
  }
  return false;
}

export function isSafeRef(ref: string): boolean {
  if (ref.length === 0 || ref.length > 200 || ref.startsWith("-") || ref.endsWith("/"))
    return false;
  if (ref.includes("..") || ref.endsWith(".lock")) return false;
  return ref.split("/").every((s) => s !== "." && REF_SEGMENT.test(s));
}

/** Accepts only `https://github.com/<owner>/<repo>` with an optional `/tree/<ref>`. */
export function parseTarget(input: string): ParseResult {
  if (hasUnsafeCharacter(input)) return reject("URL contains whitespace or control characters");
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return reject(`not a URL: ${JSON.stringify(input)}`);
  }
  if (url.protocol !== "https:" || url.hostname !== "github.com")
    return reject(`only https://github.com URLs are accepted, got ${url.origin}`);
  if (url.username !== "" || url.password !== "" || url.port !== "")
    return reject("credentials and ports are not accepted");
  if (url.search !== "" || url.hash !== "")
    return reject("query strings and fragments are not accepted");
  if (url.pathname.includes("%")) return reject("percent-encoding is not accepted");
  const parts = url.pathname.replace(/\/$/, "").split("/").slice(1);
  const [owner = "", repoRaw = "", tree, ...refParts] = parts;
  const repo = repoRaw.replace(/\.git$/, "");
  if (!OWNER.test(owner) || !REPO.test(repo) || repo === "." || repo === "..")
    return reject("invalid owner or repository name");
  if (tree === undefined) return { ok: true, value: build(owner, repo, undefined) };
  if (tree !== "tree" || refParts.length === 0)
    return reject("only /tree/<ref> paths are accepted");
  const ref = refParts.join("/");
  if (!isSafeRef(ref)) return reject(`unsafe ref ${JSON.stringify(ref)}`);
  return { ok: true, value: build(owner, repo, ref) };
}

function build(owner: string, repo: string, ref: string | undefined): HauntTarget {
  return { owner, repo, ref, cloneUrl: `https://github.com/${owner}/${repo}.git` };
}

/** `--target` is an npm package name (optionally scoped). Nothing else reaches a child process. */
export function isPackageName(name: string): boolean {
  return /^(?:@[a-z0-9~][a-z0-9._~-]*\/)?[a-z0-9~][a-z0-9._~-]*$/.test(name) && name.length <= 214;
}
