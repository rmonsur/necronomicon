import type { TargetKey } from "./types";

export interface Injection {
  id: string;
  label: string;
  scar: string;
  /** Ordered [find, replace] pairs. Every `find` must occur, otherwise the source has drifted. */
  edits: readonly (readonly [string, string])[];
}

export const INJECTIONS: Readonly<Record<TargetKey, readonly Injection[]>> = {
  optimist: [
    {
      id: "cve",
      label: "Inject CVE-2020-7598 (__proto__)",
      scar: "CVE-2020-7598",
      edits: [
        ["FORBIDDEN_SEGMENTS.has(segment)", "false"],
        ["!Object.hasOwn(Object(o), key)", "false"],
      ],
    },
    {
      id: "blank-coercion",
      label: "Inject blank-string coercion bug",
      scar: "legacy: --a= is the number 0",
      edits: [
        [
          'typeof value !== "string" || Number.isNaN(num)',
          'typeof value !== "string" || value.trim() === "" || Number.isNaN(num)',
        ],
      ],
    },
    {
      id: "short-flag",
      label: "Inject anchored true/false bug",
      scar: "legacy: -x truefoo consumes the value",
      edits: [["/true|false/.test(next)", "/^(true|false)$/.test(next)"]],
    },
  ],
  jsonselect: [
    {
      id: "typeof-null",
      label: "Inject typeof null Bug",
      scar: "TYPEOF-NULL",
      edits: [['if (value === null) return "null";', ""]],
    },
    {
      id: "escaped-quote",
      label: "Inject Escaped-Quote Regression",
      scar: "ESCAPED-QUOTE",
      edits: [["jsonParse(m[8])", "(m[8] as string).slice(1, -1)"]],
    },
    {
      id: "hasown",
      label: "Inject hasOwnProperty crash",
      scar: "HASOWN-KEY",
      edits: [
        [
          "Object.prototype.hasOwnProperty.call(obj, key)",
          "(obj as { hasOwnProperty(k: string): boolean }).hasOwnProperty(key)",
        ],
      ],
    },
  ],
};

/** Returns the mutated source, or throws when an expected snippet is missing. */
export function applyInjection(source: string, injection: Injection): string {
  let out = source;
  for (const [find, replace] of injection.edits) {
    if (!out.includes(find)) {
      throw new Error(`injection "${injection.id}" cannot find: ${find}`);
    }
    out = out.split(find).join(replace);
  }
  return out;
}
