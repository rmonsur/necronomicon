/**
 * A candle per round. Blind rounds burn steady; repair rounds flicker, because their verdicts
 * were not blind. Decorative: the round's text badge carries the same information.
 */
export function RoundCandle({ repair }: { repair: boolean }) {
  return (
    <svg
      className={`round-candle${repair ? " candle-flicker" : ""}`}
      viewBox="0 0 12 20"
      width="10"
      height="17"
      aria-hidden="true"
      focusable="false"
    >
      <path
        className="candle-flame"
        d="M6 1C4 4 3.5 5.5 3.5 6.8a2.5 2.5 0 0 0 5 0C8.5 5.5 8 4 6 1Z"
      />
      <rect x="3.5" y="9.5" width="5" height="9.5" rx="0.5" className="candle-wax" />
    </svg>
  );
}
