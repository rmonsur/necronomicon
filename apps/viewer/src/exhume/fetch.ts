/**
 * The viewer's only network module (spec 12, R12.6, R12.9). It talks to three public, keyless,
 * CORS-enabled endpoints and nothing else: registry.npmjs.org, api.osv.dev, cdn.jsdelivr.net.
 */

export type Step = "registry" | "osv" | "source";

export class FetchStepError extends Error {
  constructor(
    readonly step: Step,
    message: string,
    /** HTTP status when the endpoint answered with an error, so callers can tell 404 from an outage. */
    readonly status?: number,
  ) {
    super(message);
  }
}

export interface Advisory {
  id: string;
  aliases: string[];
  summary: string;
}

export interface ExhumedPackage {
  name: string;
  version: string;
  publishedAt: string | null;
  mainFile: string;
  source: string;
  advisories: Advisory[];
}

interface Packument {
  "dist-tags"?: Record<string, string>;
  time?: Record<string, string>;
  versions?: Record<string, { main?: string }>;
}

const NAME = /^(@[a-z0-9][\w.-]*\/)?[a-z0-9][\w.-]*$/i;
const MAX_SOURCE_BYTES = 600_000;

export function parseSpec(spec: string): { name: string; version: string | undefined } | undefined {
  const trimmed = spec.trim();
  const at = trimmed.lastIndexOf("@");
  const name = at > 0 ? trimmed.slice(0, at) : trimmed;
  const version = at > 0 ? trimmed.slice(at + 1) : undefined;
  if (!NAME.test(name) || name.length > 214) return undefined;
  if (version !== undefined && !/^[\w.+-]{1,64}$/.test(version)) return undefined;
  return { name, version };
}

function encodeName(name: string): string {
  return name.startsWith("@") ? `@${encodeURIComponent(name.slice(1))}` : encodeURIComponent(name);
}

async function getJson<T>(step: Step, url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (error) {
    throw new FetchStepError(step, error instanceof Error ? error.message : "network error");
  }
  if (!response.ok)
    throw new FetchStepError(
      step,
      `HTTP ${response.status} from ${new URL(url).hostname}`,
      response.status,
    );
  return (await response.json()) as T;
}

function mainCandidates(main: string | undefined): string[] {
  const m = (main ?? "index.js").replace(/^\.\//, "").replace(/\/$/, "");
  if (/\.(c|m)?js$/.test(m)) return [m];
  return [`${m}.js`, `${m}/index.js`];
}

export async function exhumePackage(spec: string): Promise<ExhumedPackage> {
  const parsed = parseSpec(spec);
  if (!parsed) throw new FetchStepError("registry", `not a valid npm package spec: ${spec}`);
  const pack = await getJson<Packument>(
    "registry",
    `https://registry.npmjs.org/${encodeName(parsed.name)}`,
  ).catch((error: unknown) => {
    // A 404 is a name npm does not know, not an outage: say so instead of "try again".
    if (error instanceof FetchStepError && error.status === 404) {
      throw new FetchStepError("registry", `npm has no package named ${parsed.name}`, 404);
    }
    throw error;
  });
  const version = parsed.version ?? pack["dist-tags"]?.["latest"];
  if (!version || !pack.versions?.[version]) {
    throw new FetchStepError("registry", `${parsed.name} has no version ${version ?? "(latest)"}`);
  }

  const osv = await getJson<{ vulns?: { id: string; aliases?: string[]; summary?: string }[] }>(
    "osv",
    "https://api.osv.dev/v1/query",
    {
      method: "POST",
      // text/plain keeps this a simple CORS request; OSV accepts it.
      headers: { "content-type": "text/plain" },
      body: JSON.stringify({ package: { name: parsed.name, ecosystem: "npm" }, version }),
    },
  );

  let source: string | undefined;
  let mainFile = "";
  for (const file of mainCandidates(pack.versions[version]?.main)) {
    let response: Response;
    try {
      response = await fetch(`https://cdn.jsdelivr.net/npm/${parsed.name}@${version}/${file}`);
    } catch (error) {
      throw new FetchStepError("source", error instanceof Error ? error.message : "network error");
    }
    if (!response.ok) continue;
    const text = await response.text();
    if (text.length > MAX_SOURCE_BYTES) {
      throw new FetchStepError(
        "source",
        `${file} is ${text.length.toLocaleString("en-US")} bytes; the limit is ${MAX_SOURCE_BYTES.toLocaleString("en-US")}`,
      );
    }
    source = text;
    mainFile = file;
    break;
  }
  if (source === undefined) {
    throw new FetchStepError(
      "source",
      `no JavaScript main file found on jsDelivr (tried ${mainCandidates(pack.versions[version]?.main).join(", ")}); types-only packages such as @types/* have none`,
    );
  }

  return {
    name: parsed.name,
    version,
    publishedAt: pack.time?.[version] ?? null,
    mainFile,
    source,
    advisories: (osv.vulns ?? []).map((v) => ({
      id: v.id,
      aliases: v.aliases ?? [],
      summary: v.summary ?? "",
    })),
  };
}
