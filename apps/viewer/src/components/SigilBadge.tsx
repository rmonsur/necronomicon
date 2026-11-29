interface Props {
  state: "failed" | "proven";
  /** Full SHA-256 of the receipt (proven) or of the failing source (failed). */
  hash?: string;
  trials?: number;
}

const EMERALD = "#10B981";
const CRIMSON = "#E11D48";

/** Wireframe polyhedron: intact and glowing when proven, fractured when failed. */
export function SigilBadge({ state, hash, trials }: Props) {
  const colour = state === "proven" ? EMERALD : CRIMSON;
  const short = hash ? `${hash.slice(0, 8)}…${hash.slice(-6)}` : "";
  return (
    <div
      className={`sigil ${state === "proven" ? "sigil-proven" : "sigil-failed"}`}
      data-testid={`sigil-${state}`}
      role="img"
      aria-label={
        state === "proven" ? "Receipt sealed: all trials proven" : "Receipt broken: SHA-256 fail"
      }
    >
      <svg width="72" height="72" viewBox="0 0 72 72" fill="none" stroke={colour} strokeWidth="1.5">
        {state === "proven" ? (
          <g>
            <polygon points="36,4 64,20 64,52 36,68 8,52 8,20" />
            <polyline points="8,20 36,36 64,20" />
            <line x1="36" y1="36" x2="36" y2="68" />
            <polygon points="36,14 52,26 36,36 20,26" opacity="0.6" />
          </g>
        ) : (
          <g>
            <polygon points="36,4 64,20 60,50 34,66 8,52 8,20" strokeDasharray="6 3" />
            <polyline points="8,20 30,34 64,20" />
            <line x1="34" y1="38" x2="38" y2="66" />
            <polyline points="30,34 40,42 33,50 42,58" stroke={colour} strokeWidth="2" />
            <line x1="46" y1="14" x2="52" y2="26" opacity="0.5" />
          </g>
        )}
      </svg>
      <div>
        <span className="stamp" style={{ color: colour }}>
          {state === "proven"
            ? `${(trials ?? 0).toLocaleString("en-US")} / ${(trials ?? 0).toLocaleString("en-US")} PROVEN`
            : "SHA-256 FAIL"}
        </span>
        {short ? <div className="hash">{short}</div> : null}
      </div>
    </div>
  );
}
