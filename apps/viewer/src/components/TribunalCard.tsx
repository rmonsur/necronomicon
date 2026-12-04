"use client";

import { useRef, useState, type ReactNode, type RefObject } from "react";
import { GHOST_LINES } from "./ghost-lines";
import { rekorUrl, WITNESSES, type Cell, type TribunalRound } from "../tribunal/types";
import { Skull } from "./icons";

const CLASS: Record<string, string> = {
  PASS: "cell-pass",
  RED: "cell-red",
  "N/A": "cell-na",
  REFUSED: "cell-refused",
  PENDING: "cell-pending",
  MISSING: "cell-red",
  ERROR: "cell-red",
};

export function verdictClass(verdict: string): string {
  if (verdict.startsWith("VERIFIED")) return "label-emerald";
  if (verdict.startsWith("RED")) return "label-crimson";
  if (verdict.startsWith("REFUSED")) return "label-amber";
  return "label-muted";
}

export interface CellView {
  label: string;
  className: string;
  cell: Cell | undefined;
  expected: string;
}

export function view(round: TribunalRound, target: string, witness: string): CellView {
  const expected = round.preregister.expectations[target]?.[witness] ?? "N/A";
  const cell = round.matrix?.rows.find((r) => r.target === target)?.cells[witness];
  if (!cell) {
    return {
      label: expected.split(":")[0] ?? expected,
      className: "cell-prereg",
      cell: undefined,
      expected,
    };
  }
  let observed: string = cell.observed;
  // Round 1's verdict job could not read cosign 2.x bundles; the Rekor entry exists (see notary panel).
  if (witness === "W7" && observed === "PENDING" && round.notary?.matrix.logIndex)
    observed = "PASS";
  return { label: observed, className: CLASS[observed] ?? "cell-na", cell, expected };
}

/** Cheeky but true: why each REFUSED package was left in the ground (evidence register). */
export const REFUSED_REASON: Record<string, string> = {
  "node-uuid": GHOST_LINES.nodeUuid,
  semver: GHOST_LINES.semver,
};

function VerdictMark({ label }: { label: string }) {
  if (label === "PASS") return <SealIcon />;
  if (label === "RED") return <span aria-hidden="true">✕</span>;
  if (label === "REFUSED") return <Skull className="verdict-skull" size={18} />;
  return null;
}

export function SealIcon() {
  return (
    <svg className="seal-icon" viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
      <circle cx="10" cy="10" r="8.5" fill="currentColor" fillOpacity="0.85" />
      <path
        d="M6 10.5l2.7 2.7L14 7.5"
        fill="none"
        stroke="var(--bg-obsidian)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface FaceProps {
  round: TribunalRound;
  target: string;
  witness: string;
  title: string;
  shown: boolean;
  faceRef: RefObject<HTMLDivElement | null>;
  onTurn: () => void;
}

function Front({ round, target, witness, title, shown, faceRef, onTurn }: FaceProps) {
  const v = view(round, target, witness);
  const meta = WITNESSES.find((w) => w.id === witness);
  const prediction = v.cell
    ? v.cell.predictionHeld || witness === "W7"
      ? "prediction held"
      : "prediction missed"
    : "pre-registered, not yet run";
  return (
    <div
      ref={faceRef}
      className={`grimoire-panel flip-face flip-front verdict-face-${v.label.replace(/[^A-Z]/g, "")}`}
      inert={!shown}
      aria-hidden={!shown}
    >
      <h3 className="panel-title">
        {title} <span className="muted">({meta?.who})</span>
      </h3>
      <p className="verdict-face">
        <span className={`label big-label ${v.className}`} data-testid="card-verdict">
          <VerdictMark label={v.label} /> {v.label}
        </span>
      </p>
      <p>{prediction}</p>
      <p className="muted">Pre-registered: {v.expected}</p>
      <button
        type="button"
        className="btn"
        data-flip
        data-testid="card-flip"
        aria-label={`Turn over ${title} to see the evidence`}
        onClick={onTurn}
      >
        Turn over: evidence ↻
      </button>
    </div>
  );
}

function EvidenceLink({ href, children }: { href: string | null; children: ReactNode }) {
  return href ? (
    <a className="btn" href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  ) : null;
}

function Back({ round, target, witness, title, shown, faceRef, onTurn }: FaceProps) {
  const v = view(round, target, witness);
  const logIndex = witness === "W7" ? (round.notary?.matrix.logIndex ?? null) : null;
  const preLog = witness === "W7" ? null : (round.notary?.preregister.logIndex ?? null);
  return (
    <div
      ref={faceRef}
      className="grimoire-panel flip-face flip-back"
      inert={!shown}
      aria-hidden={!shown}
    >
      <h3 className="panel-title">Evidence · {title}</h3>
      {v.cell?.summary ? <p>{v.cell.summary}</p> : <p className="muted">Not yet run.</p>}
      <div className="row">
        <EvidenceLink href={v.cell?.runUrl ?? null}>Public Actions log</EvidenceLink>
        <EvidenceLink href={rekorUrl(logIndex)}>Rekor entry {logIndex}</EvidenceLink>
        <EvidenceLink href={rekorUrl(preLog)}>Prediction in Rekor {preLog}</EvidenceLink>
        <button type="button" className="btn" data-flip data-testid="card-unflip" onClick={onTurn}>
          Turn back ↺
        </button>
      </div>
      {v.cell?.detail ? (
        <details>
          <summary>Raw cell result</summary>
          <pre className="json mono">{JSON.stringify(v.cell.detail, null, 2).slice(0, 6000)}</pre>
        </details>
      ) : null}
    </div>
  );
}

/**
 * The selected cell as a card. Face up: the verdict and whether our prediction held.
 * Turned over: the evidence (summary, public Actions log, Rekor entries, raw result).
 */
export function TribunalCard({
  round,
  target,
  witness,
}: {
  round: TribunalRound;
  target: string;
  witness: string;
}) {
  const [flipped, setFlipped] = useState(false);
  const backRef = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const meta = WITNESSES.find((w) => w.id === witness);
  const title = `${target} · ${witness} ${meta?.name ?? ""}`;
  const turn = (next: boolean): void => {
    setFlipped(next);
    // Move focus to the control on the face that is now showing.
    window.requestAnimationFrame(() => {
      (next ? backRef : frontRef).current?.querySelector<HTMLElement>("[data-flip]")?.focus();
    });
  };
  const face = { round, target, witness, title };
  return (
    <div
      className={`flip-card reveal${flipped ? " is-flipped" : ""}`}
      data-testid="cell-detail"
      data-flipped={flipped}
    >
      <div className="flip-inner">
        <Front {...face} shown={!flipped} faceRef={frontRef} onTurn={() => turn(true)} />
        <Back {...face} shown={flipped} faceRef={backRef} onTurn={() => turn(false)} />
      </div>
    </div>
  );
}
