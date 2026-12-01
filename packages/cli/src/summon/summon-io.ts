/**
 * The only network module of SUMMON (spec 09). Public keyless endpoints only.
 * Every response is cached on disk so a re-run with the same cache is deterministic (R9.7).
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface HttpResult<T> {
  ok: boolean;
  status: number;
  body: T | undefined;
  error?: string;
  link?: string;
}

export interface Fetcher {
  json<T>(url: string, init?: { method?: string; body?: string }): Promise<HttpResult<T>>;
  text(url: string): Promise<HttpResult<string>>;
}

const ALLOWED_HOSTS = new Set([
  "api.github.com",
  "api.osv.dev",
  "registry.npmjs.org",
  "api.npmjs.org",
  "cdn.jsdelivr.net",
]);

function cacheKey(url: string, body?: string): string {
  return createHash("sha256")
    .update(`${url}\n${body ?? ""}`)
    .digest("hex")
    .slice(0, 32);
}

function headersFor(url: string): Record<string, string> {
  const headers: Record<string, string> = { "user-agent": "necronomicon-summon" };
  const token = process.env["GITHUB_TOKEN"];
  // The token is optional and is never logged or written to output (R9.9).
  if (token && new URL(url).hostname === "api.github.com")
    headers["authorization"] = `Bearer ${token}`;
  if (url.includes("api.osv.dev")) headers["content-type"] = "application/json";
  return headers;
}

async function once(
  url: string,
  init?: { method?: string; body?: string },
): Promise<HttpResult<string>> {
  try {
    const response = await fetch(url, {
      method: init?.method ?? "GET",
      headers: headersFor(url),
      ...(init?.body !== undefined ? { body: init.body } : {}),
      signal: AbortSignal.timeout(30_000),
    });
    const text = await response.text();
    const link = response.headers.get("link") ?? undefined;
    return {
      ok: response.ok,
      status: response.status,
      body: text,
      ...(link ? { link } : {}),
      ...(response.ok ? {} : { error: `HTTP ${response.status}` }),
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      body: undefined,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/** Fetch with one retry (R9.8) and an on-disk cache keyed by URL and body. */
export function createFetcher(cacheDir: string): Fetcher {
  async function raw(
    url: string,
    init?: { method?: string; body?: string },
  ): Promise<HttpResult<string>> {
    const host = new URL(url).hostname;
    if (!ALLOWED_HOSTS.has(host))
      return { ok: false, status: 0, body: undefined, error: `host not allowed: ${host}` };
    const file = join(cacheDir, `${cacheKey(url, init?.body)}.json`);
    try {
      return JSON.parse(await readFile(file, "utf8")) as HttpResult<string>;
    } catch {
      // not cached yet
    }
    let result = await once(url, init);
    if (!result.ok && (result.status === 0 || result.status >= 500 || result.status === 429)) {
      await new Promise((r) => setTimeout(r, 1500));
      result = await once(url, init);
    }
    // Cache successes and definitive misses (404) so re-runs are stable; never cache transient errors.
    if (result.ok || result.status === 404) {
      await mkdir(cacheDir, { recursive: true });
      await writeFile(file, JSON.stringify(result), "utf8");
    }
    return result;
  }
  return {
    async json<T>(url: string, init?: { method?: string; body?: string }): Promise<HttpResult<T>> {
      const r = await raw(url, init);
      if (!r.ok || r.body === undefined) return { ...r, body: undefined };
      try {
        return { ...r, body: JSON.parse(r.body) as T };
      } catch {
        return { ok: false, status: r.status, body: undefined, error: "invalid JSON" };
      }
    },
    text: raw,
  };
}

/** Next page URL from a GitHub `Link` header. */
export function nextLink(link: string | undefined): string | undefined {
  if (!link) return undefined;
  for (const part of link.split(",")) {
    const m = /<([^>]+)>;\s*rel="next"/.exec(part);
    if (m) return m[1];
  }
  return undefined;
}
