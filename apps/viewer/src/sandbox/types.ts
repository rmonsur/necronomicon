export type TargetKey = "optimist" | "jsonselect";

export interface RunRequest {
  target: TargetKey;
  source: string;
  trials: number;
  seed: number;
  today: string;
}

export type RunVerdict =
  | "VERIFIED_EQUIVALENT"
  | "FAILED"
  | "REJECTED_FIREWALL"
  | "COMPILE_ERROR";

export interface RunResponse {
  verdict: RunVerdict;
  trials: number;
  failedAtTrial?: number;
  counterexample?: unknown;
  scarId?: string;
  failureReason?: string;
  firewallImports: number;
  legacySha256: string;
  modernSha256: string;
  receipt?: string;
  elapsedMs: number;
  message?: string;
}
