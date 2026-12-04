"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { TARGET_DATA } from "../generated/data";
import { GhostGuide, GhostProvider, useGhostVisible } from "./GhostGuide";
import type { TargetKey } from "../sandbox/types";

interface TargetState {
  target: TargetKey;
  setTarget: (key: TargetKey) => void;
}

const TargetContext = createContext<TargetState | undefined>(undefined);

export function useTarget(): TargetState {
  const value = useContext(TargetContext);
  if (!value) throw new Error("useTarget must be used inside AppShell");
  return value;
}

const TABS = [
  { href: "/", label: "Try Any npm Package" },
  { href: "/stuck/", label: "Stuck List" },
  { href: "/tribunal/", label: "The Tribunal" },
  { href: "/replay/", label: "Exploit Replay" },
  { href: "/prover/", label: "Clean-Room Prover" },
  { href: "/specs/", label: "Specs & Code Anchors" },
  { href: "/drift/", label: "Live Drift Gate" },
] as const;

/** Screens that work on the two in-browser demo targets (optimist, JSONSelect). */
const TARGETED = new Set(["/prover/", "/specs/", "/drift/"]);

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <GhostProvider>
      <Shell>{children}</Shell>
    </GhostProvider>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const ghostVisible = useGhostVisible();
  const [target, setTarget] = useState<TargetKey>("optimist");
  const pathname = usePathname();
  const value = useMemo(() => ({ target, setTarget }), [target]);
  const normalised = pathname === "/" ? "/" : `${pathname.replace(/\/$/, "")}/`;
  // /exhume/ is the old address of the home page and renders the same screen.
  const current = normalised === "/exhume/" ? "/" : normalised;

  return (
    <TargetContext.Provider value={value}>
      <div className={`shell${ghostVisible ? " has-ghost" : ""}`}>
        <header className="topbar">
          <h1 className="wordmark">
            <Link href="/">NECRONOMICON</Link>
          </h1>
          <nav className="tabs" aria-label="Screens">
            {TABS.map((tab) => (
              <Link
                key={tab.href}
                className="tab"
                href={tab.href}
                {...(current === tab.href ? { "aria-current": "page" as const } : {})}
              >
                {tab.label}
              </Link>
            ))}
          </nav>
        </header>
        {TARGETED.has(current) ? (
          <div className="switcher" role="group" aria-label="Demo package">
            <span className="muted">Demo package</span>
            {(Object.keys(TARGET_DATA) as TargetKey[]).map((key) => (
              <button
                key={key}
                className="chip"
                aria-pressed={target === key}
                data-testid={`target-${key}`}
                onClick={() => setTarget(key)}
              >
                {TARGET_DATA[key].label}{" "}
                <span className="chip-badge mono">{TARGET_DATA[key].badge}</span>
              </button>
            ))}
          </div>
        ) : null}
        <GhostGuide />
        {children}
      </div>
    </TargetContext.Provider>
  );
}
