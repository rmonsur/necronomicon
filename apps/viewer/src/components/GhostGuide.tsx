"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

interface GhostState {
  line: string | null;
  setLine: (line: string | null) => void;
  dismissed: boolean;
  dismiss: () => void;
  restore: () => void;
}

const GhostContext = createContext<GhostState | undefined>(undefined);
const STORAGE_KEY = "necronomicon.ghost.dismissed";

export function GhostProvider({ children }: { children: ReactNode }) {
  const [line, setLine] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(STORAGE_KEY) === "1") setDismissed(true);
    } catch {
      /* storage can be blocked; the ghost then reappears on reload */
    }
  }, []);

  const dismiss = useCallback(() => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(STORAGE_KEY, "1");
    } catch {
      /* see above */
    }
  }, []);
  const restore = useCallback(() => {
    setDismissed(false);
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* see above */
    }
  }, []);

  const value = useMemo(
    () => ({ line, setLine, dismissed, dismiss, restore }),
    [line, dismissed, dismiss, restore],
  );
  return <GhostContext.Provider value={value}>{children}</GhostContext.Provider>;
}

function useGhost(): GhostState {
  const value = useContext(GhostContext);
  if (!value) throw new Error("useGhost must be used inside GhostProvider");
  return value;
}

/** A screen calls this with the line for its current context, or null for none. */
export function useGhostLine(line: string | null): void {
  const { setLine } = useGhost();
  useEffect(() => {
    setLine(line);
    return () => setLine(null);
  }, [line, setLine]);
}

/** True while a line is showing, so the shell can reserve the desktop gutter. */
export function useGhostVisible(): boolean {
  const { line, dismissed } = useGhost();
  return line !== null && !dismissed;
}

function GhostArt() {
  return (
    <svg
      className="ghost-art"
      viewBox="0 0 64 72"
      width="48"
      height="54"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M32 4C17 4 8 15 8 29v33c0 3 3 4 5 2l6-6 6 6c2 2 5 2 7 0l0 0 6-6 6 6c2 2 5 1 5-2l5-2V29C54 15 47 4 32 4Z"
        fill="var(--ink-bone)"
        fillOpacity="0.92"
        stroke="var(--border-brass-bright)"
        strokeWidth="2"
      />
      <ellipse cx="24" cy="30" rx="4" ry="5.5" fill="var(--bg-obsidian)" />
      <ellipse cx="40" cy="30" rx="4" ry="5.5" fill="var(--bg-obsidian)" />
      <path
        d="M26 44q6 5 12 0"
        fill="none"
        stroke="var(--bg-obsidian)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** "Clerk of the Tribunal". Desktop: a card in the right gutter. Narrower: an in-flow bar. */
export function GhostGuide() {
  const { line, dismissed, dismiss, restore } = useGhost();
  if (line === null) return null;
  if (dismissed) {
    return (
      <button type="button" className="ghost-restore" data-testid="ghost-restore" onClick={restore}>
        Call back the Clerk
      </button>
    );
  }
  return (
    <aside className="ghost" data-testid="ghost" aria-label="Clerk of the Tribunal">
      <GhostArt />
      <div className="ghost-body">
        <span className="ghost-name">Clerk of the Tribunal</span>
        <p className="ghost-line" data-testid="ghost-line" aria-live="polite">
          {line}
        </p>
      </div>
      <button
        type="button"
        className="ghost-dismiss"
        data-testid="ghost-dismiss"
        aria-label="Dismiss the Clerk"
        onClick={dismiss}
      >
        <span aria-hidden="true">×</span>
      </button>
    </aside>
  );
}
