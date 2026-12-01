"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { TARGET_DATA } from "../generated/data";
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
  { href: "/", label: "0. The Tribunal" },
  { href: "/prover/", label: "1. Clean-Room Prover" },
  { href: "/specs/", label: "2. Specs & Code Anchors" },
  { href: "/drift/", label: "3. Live Drift Gate" },
  { href: "/replay/", label: "Exploit Replay" },
  { href: "/exhume/", label: "Try Any npm Package" },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<TargetKey>("optimist");
  const pathname = usePathname();
  const value = useMemo(() => ({ target, setTarget }), [target]);
  const current = pathname === "/" ? "/" : `${pathname.replace(/\/$/, "")}/`;

  return (
    <TargetContext.Provider value={value}>
      <div className="shell">
        <header className="topbar">
          <h1 className="wordmark">NECRONOMICON</h1>
          <div className="switcher" role="group" aria-label="Target repository">
            {(Object.keys(TARGET_DATA) as TargetKey[]).map((key) => (
              <button
                key={key}
                className="chip"
                aria-pressed={target === key}
                data-testid={`target-${key}`}
                onClick={() => setTarget(key)}
              >
                {TARGET_DATA[key].label} [{TARGET_DATA[key].badge}]
              </button>
            ))}
          </div>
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
        {children}
      </div>
    </TargetContext.Provider>
  );
}
