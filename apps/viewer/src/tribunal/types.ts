export type Observed = "PASS" | "RED" | "N/A" | "REFUSED" | "PENDING" | "MISSING" | "ERROR";

export interface Cell {
  expected: string;
  observed: Observed;
  predictionHeld: boolean;
  summary: string;
  runUrl: string | null;
  detail: Record<string, unknown> | null;
}

export interface Row {
  target: string;
  verdict: string;
  cells: Record<string, Cell>;
}

export interface RekorEntry {
  logIndex: number | null;
  integratedTime: number | null;
}

export interface TribunalRound {
  round: number;
  preregister: {
    round: number;
    createdAt: string;
    rule: string;
    expectations: Record<string, Record<string, string>>;
    follows?: { round: number; run: string; findings?: string };
    blind?: { targets: string[]; statement?: string };
    strangerToScar?: { scar: string; foundBy: string; change: string }[];
  };
  matrix: { rows: Row[]; notary: { runUrl: string | null } | null; generatedAt: string } | null;
  notary: { runUrl: string; preregister: RekorEntry; matrix: RekorEntry } | null;
}

export const WITNESSES = [
  { id: "W0", name: "Self-check", who: "Necronomicon (no veto)" },
  { id: "W1", name: "The Author", who: "Package's own tests at the legacy tag" },
  { id: "W2", name: "The Healer", who: "Tests from the CVE fix commit" },
  { id: "W3", name: "The Strangers", who: "Dependents' test suites" },
  { id: "W4", name: "The World", who: "Real-world input corpus" },
  { id: "W5", name: "The Attacker", who: "Published PoCs + recheck" },
  { id: "W6", name: "The Typesmith", who: "DefinitelyTyped tests" },
  { id: "W7", name: "The Notary", who: "Sigstore Rekor + public CI" },
] as const;

export function rekorUrl(logIndex: number | null | undefined): string | null {
  return logIndex === null || logIndex === undefined
    ? null
    : `https://search.sigstore.dev/?logIndex=${logIndex}`;
}
