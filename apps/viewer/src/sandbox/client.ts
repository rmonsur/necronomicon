import type { RunRequest, RunResponse } from "./types";

const TIMEOUT_MS = 60_000;

/** One fresh worker per run: built-in mutations from a bad draft cannot leak into the next run. */
export function runInWorker(request: RunRequest): Promise<RunResponse> {
  return new Promise((resolve) => {
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    const finish = (response: RunResponse): void => {
      clearTimeout(timer);
      worker.terminate();
      resolve(response);
    };
    const timer = setTimeout(
      () =>
        finish({
          verdict: "COMPILE_ERROR",
          trials: 0,
          firewallImports: 0,
          legacySha256: "",
          modernSha256: "",
          elapsedMs: TIMEOUT_MS,
          message: "run timed out (possible infinite loop in the edited source)",
        }),
      TIMEOUT_MS,
    );
    worker.onmessage = (event: MessageEvent<RunResponse>) => finish(event.data);
    worker.onerror = (event) =>
      finish({
        verdict: "COMPILE_ERROR",
        trials: 0,
        firewallImports: 0,
        legacySha256: "",
        modernSha256: "",
        elapsedMs: 0,
        message: event.message,
      });
    worker.postMessage(request);
  });
}
