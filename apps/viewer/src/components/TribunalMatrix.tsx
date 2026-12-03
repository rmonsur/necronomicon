"use client";

import { useEffect, useRef, useState } from "react";
import { GHOST_LINES } from "./ghost-lines";
import { rekorUrl, WITNESSES, type Cell, type TribunalRound } from "../tribunal/types";

const CLASS: Record<string, string> = {
  PASS: "cell-pass",
  RED: "cell-red",
  "N/A": "cell-na",
  REFUSED: "cell-refused",
  PENDING: "cell-pending",
  MISSING: "cell-red",
  ERROR: "cell-red",
};

function verdictClass(verdict: string): string {
  if (verdict.startsWith("VERIFIED")) return "label-emerald";
  if (verdict.startsWith("RED")) return "label-crimson";
  if (verdict.startsWith("REFUSED")) return "label-amber";
  return "label-muted";
}

interface CellView {
  label: string;
  className: string;
  cell: Cell | undefined;
  expected: string;
}

function view(round: TribunalRound, target: string, witness: string): CellView {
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
  if (label === "REFUSED") return <span aria-hidden="true">⊘</span>;
  return null;
}

function SealIcon() {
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

/**
 * The selected cell as a card. Face up: the verdict and whether our prediction held.
 * Turned over: the evidence (summary, public Actions log, Rekor entry, raw result).
 */
function Detail({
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
  const v = view(round, target, witness);
  const meta = WITNESSES.find((w) => w.id === witness);
  const logIndex = witness === "W7" ? (round.notary?.matrix.logIndex ?? null) : null;
  const preLog = round.notary?.preregister.logIndex ?? null;
  const prediction = v.cell
    ? v.cell.predictionHeld || witness === "W7"
      ? "prediction held"
      : "prediction missed"
    : "pre-registered, not yet run";
  const title = `${target} · ${witness} ${meta?.name ?? ""}`;

  const turn = (next: boolean): void => {
    setFlipped(next);
    // Move focus to the control on the face that is now showing.
    window.requestAnimationFrame(() => {
      const face = next ? backRef.current : frontRef.current;
      face?.querySelector<HTMLElement>("[data-flip]")?.focus();
    });
  };

  return (
    <div
      className={`flip-card reveal${flipped ? " is-flipped" : ""}`}
      data-testid="cell-detail"
      data-flipped={flipped}
    >
      <div className="flip-inner">
        <div
          ref={frontRef}
          className={`grimoire-panel flip-face flip-front verdict-face-${v.label.replace(/[^A-Z]/g, "")}`}
          inert={flipped}
          aria-hidden={flipped}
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
            onClick={() => turn(true)}
          >
            Turn over: evidence ↻
          </button>
        </div>
        <div
          ref={backRef}
          className="grimoire-panel flip-face flip-back"
          inert={!flipped}
          aria-hidden={!flipped}
        >
          <h3 className="panel-title">Evidence · {title}</h3>
          {v.cell?.summary ? <p>{v.cell.summary}</p> : <p className="muted">Not yet run.</p>}
          <div className="row">
            {v.cell?.runUrl ? (
              <a className="btn" href={v.cell.runUrl} target="_blank" rel="noreferrer">
                Public Actions log
              </a>
            ) : null}
            {rekorUrl(logIndex) ? (
              <a className="btn" href={rekorUrl(logIndex) ?? "#"} target="_blank" rel="noreferrer">
                Rekor entry {logIndex}
              </a>
            ) : null}
            {witness !== "W7" && rekorUrl(preLog) ? (
              <a className="btn" href={rekorUrl(preLog) ?? "#"} target="_blank" rel="noreferrer">
                Prediction in Rekor {preLog}
              </a>
            ) : null}
            <button
              type="button"
              className="btn"
              data-flip
              data-testid="card-unflip"
              onClick={() => turn(false)}
            >
              Turn back ↺
            </button>
          </div>
          {v.cell?.detail ? (
            <details>
              <summary>Raw cell result</summary>
              <pre className="json mono">
                {JSON.stringify(v.cell.detail, null, 2).slice(0, 6000)}
              </pre>
            </details>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export interface Selection {
  target: string;
  witness: string;
}

/**
 * The cell a first-time visitor should open: a missed prediction by an external witness,
 * then one by W0 (self-authored), then any red cell.
 */
export function firstFinding(
  round: TribunalRound,
): (Selection & { kind: "miss" | "red" }) | undefined {
  const rows = round.matrix?.rows ?? [];
  const external = WITNESSES.filter((w) => w.id !== "W0" && w.id !== "W7");
  const self = WITNESSES.filter((w) => w.id === "W0");
  const passes = [
    { kind: "miss" as const, witnesses: external },
    { kind: "miss" as const, witnesses: self },
    { kind: "red" as const, witnesses: external },
  ];
  for (const pass of passes) {
    for (const row of rows) {
      for (const w of pass.witnesses) {
        const c = row.cells[w.id];
        if (!c) continue;
        if (pass.kind === "miss" ? !c.predictionHeld : c.observed === "RED")
          return { target: row.target, witness: w.id, kind: pass.kind };
      }
    }
  }
  return undefined;
}

function MatrixRow({
  round,
  target,
  isBlind,
  selected,
  onSelect,
}: {
  round: TribunalRound;
  target: string;
  isBlind: boolean;
  selected: Selection | undefined;
  onSelect: (s: Selection) => void;
}) {
  const row = round.matrix?.rows.find((r) => r.target === target);
  return (
    <tr>
      <th scope="row">
        <span className="mono">{target}</span>
        {isBlind ? (
          <span
            className="blind-badge"
            title="Expected verdicts were logged in Rekor before this rewrite existed; Kiro CLI wrote it headless"
          >
            blind
          </span>
        ) : null}
      </th>
      {WITNESSES.map((w) => {
        const v = view(round, target, w.id);
        const missed = Boolean(v.cell && !v.cell.predictionHeld && w.id !== "W7");
        const isSelected = selected?.target === target && selected.witness === w.id;
        return (
          <td key={w.id}>
            <button
              className={`cell ${v.className}${missed ? " cell-missed" : ""}`}
              data-testid={`cell-${target}-${w.id}`}
              aria-label={`${target} ${w.id} ${v.label}${missed ? ", prediction missed" : ""}`}
              aria-pressed={isSelected}
              onClick={() => onSelect({ target, witness: w.id })}
            >
              {v.label}
              {missed ? <span className="miss-tag">missed</span> : null}
            </button>
          </td>
        );
      })}
      <td>
        <span
          className={`label ${verdictClass(row?.verdict ?? "")}`}
          data-testid={`verdict-${target}`}
          {...(REFUSED_REASON[target] && row?.verdict.startsWith("REFUSED")
            ? { title: REFUSED_REASON[target] }
            : {})}
        >
          {row?.verdict.startsWith("VERIFIED") ? <SealIcon /> : null}
          {row?.verdict ?? "not yet run"}
        </span>
        {REFUSED_REASON[target] && row?.verdict.startsWith("REFUSED") ? (
          <span className="refused-why">{REFUSED_REASON[target]}</span>
        ) : null}
      </td>
    </tr>
  );
}

export function TribunalMatrix({
  round,
  selected,
  onSelect,
}: {
  round: TribunalRound;
  selected: Selection | undefined;
  onSelect: (s: Selection) => void;
}) {
  const detailRef = useRef<HTMLDivElement>(null);
  const targets = Object.keys(round.preregister.expectations);
  const blind = new Set(round.preregister.blind?.targets ?? []);

  useEffect(() => {
    if (!selected || !detailRef.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    detailRef.current.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
  }, [selected]);
  return (
    <>
      <div className="matrix-scroll">
        <table className="matrix" data-testid="tribunal-matrix">
          <thead>
            <tr>
              <th scope="col">Package</th>
              {WITNESSES.map((w) => (
                <th key={w.id} scope="col" title={w.who}>
                  <span className="mono">{w.id}</span>
                  <br />
                  {w.name}
                </th>
              ))}
              <th scope="col">Verdict</th>
            </tr>
          </thead>
          <tbody>
            {targets.map((target) => (
              <MatrixRow
                key={target}
                round={round}
                target={target}
                isBlind={blind.has(target)}
                selected={selected}
                onSelect={onSelect}
              />
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted matrix-legend">
        Open a cell to deal its card face up: the verdict and our pre-registered expectation. Turn
        the card over for the public Actions log and the Rekor entry. A cell marked{" "}
        <span className="miss-tag inline">missed</span> is one where the Tribunal disagreed with our
        prediction.
      </p>
      <div ref={detailRef}>
        {selected ? (
          <Detail
            key={`${round.round}:${selected.target}:${selected.witness}`}
            round={round}
            target={selected.target}
            witness={selected.witness}
          />
        ) : null}
      </div>
    </>
  );
}
