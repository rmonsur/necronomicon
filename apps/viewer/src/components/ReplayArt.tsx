/** Small SVG props for the Exploit Replay panels. All decorative: state is also in text. */

export function UnlitCandle() {
  return (
    <svg
      className="replay-art"
      viewBox="0 0 40 64"
      width="32"
      height="52"
      aria-hidden="true"
      focusable="false"
    >
      <rect
        x="12"
        y="22"
        width="16"
        height="34"
        fill="var(--bg-slate-hover)"
        stroke="var(--border-brass-bright)"
        strokeWidth="1.5"
      />
      <path d="M20 22v-6" stroke="var(--ink-muted)" strokeWidth="1.5" strokeLinecap="round" />
      <path
        d="M8 58h24"
        stroke="var(--border-brass-bright)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Hourglass() {
  return (
    <svg
      className="replay-art hourglass"
      viewBox="0 0 40 56"
      width="32"
      height="45"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M8 4h24M8 52h24"
        stroke="var(--border-brass-bright)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M11 4c0 14 9 15 9 24s-9 10-9 24M29 4c0 14-9 15-9 24s9 10 9 24"
        fill="none"
        stroke="var(--ink-muted)"
        strokeWidth="1.5"
      />
      <path d="M14 8h12c-1 6-6 9-6 12 0-3-5-6-6-12Z" fill="var(--accent-amber)" />
      <path
        d="M20 40c4 2 8 6 8 12H12c0-6 4-10 8-12Z"
        fill="var(--accent-amber)"
        fillOpacity="0.6"
      />
    </svg>
  );
}

/** Emerald wax seal stamped on a broken curse. */
export function WaxSeal() {
  return (
    <svg
      className="replay-art wax-seal"
      viewBox="0 0 56 56"
      width="48"
      height="48"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M28 3l5 4 6-1 3 5 6 2 0 6 4 4-3 5 2 6-5 3-1 6-6 1-4 5-5-3-5 3-4-5-6-1-1-6-5-3 2-6-3-5 4-4 0-6 6-2 3-5 6 1z"
        fill="var(--accent-emerald)"
        fillOpacity="0.85"
        stroke="var(--accent-emerald)"
        strokeWidth="1.5"
      />
      <circle
        cx="28"
        cy="28"
        r="14"
        fill="none"
        stroke="var(--bg-obsidian)"
        strokeOpacity="0.55"
        strokeWidth="2"
      />
      <path
        d="M21 28l5 5 9-10"
        fill="none"
        stroke="var(--bg-obsidian)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
