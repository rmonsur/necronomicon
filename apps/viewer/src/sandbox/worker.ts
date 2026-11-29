import { runTrials } from "./run-trials";
import type { RunRequest, RunResponse } from "./types";

self.onmessage = (event: MessageEvent<RunRequest>): void => {
  let response: RunResponse;
  try {
    response = runTrials(event.data);
  } catch (error) {
    response = {
      verdict: "COMPILE_ERROR",
      trials: 0,
      firewallImports: 0,
      legacySha256: "",
      modernSha256: "",
      elapsedMs: 0,
      message: error instanceof Error ? error.message : String(error),
    };
  }
  self.postMessage(response);
};
