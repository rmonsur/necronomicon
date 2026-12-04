import { afterEach, describe, expect, it, vi } from "vitest";
import { exhumePackage, FetchStepError } from "../src/exhume/fetch";

// Hermetic: fetch is stubbed per URL, no network.
function stubFetch(routes: Record<string, () => Response>): void {
  vi.stubGlobal("fetch", (url: string) => {
    for (const [prefix, make] of Object.entries(routes)) {
      if (url.startsWith(prefix)) return Promise.resolve(make());
    }
    return Promise.resolve(new Response("not found", { status: 404 }));
  });
}

async function failure(spec: string): Promise<FetchStepError> {
  try {
    await exhumePackage(spec);
  } catch (error) {
    if (error instanceof FetchStepError) return error;
    throw error;
  }
  throw new Error(`${spec} did not fail`);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("exhumePackage errors", () => {
  it("a name npm does not know is reported as such, with its status, not as an outage", async () => {
    stubFetch({});
    const e = await failure("this-package-does-not-exist-necro-xyz");
    expect(e.step).toBe("registry");
    expect(e.status).toBe(404);
    expect(e.message).toBe("npm has no package named this-package-does-not-exist-necro-xyz");
  });

  it("a registry outage keeps its HTTP status in the message", async () => {
    stubFetch({ "https://registry.npmjs.org/": () => new Response("", { status: 503 }) });
    const e = await failure("minimist@1.2.5");
    expect(e.message).toBe("HTTP 503 from registry.npmjs.org");
  });

  it("a package with no JavaScript main file says which files were tried", async () => {
    stubFetch({
      "https://registry.npmjs.org/": () =>
        Response.json({ "dist-tags": { latest: "1.0.0" }, versions: { "1.0.0": {} } }),
      "https://api.osv.dev/": () => Response.json({}),
    });
    const e = await failure("@types/node");
    expect(e.step).toBe("source");
    expect(e.message).toMatch(/no JavaScript main file found on jsDelivr \(tried index\.js\)/);
    expect(e.message).toMatch(/types-only packages/);
  });
});
