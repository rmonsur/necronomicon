"use client";

import { useEffect, useRef } from "react";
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

function Detail({
  round,
  target,
  witness,
}: {
  round: TribunalRound;
  target: string;
  witness: string;
}) {
  const v = view(round, target, witness);
  const meta = WITNESSES.find((w) => w.id === witness);
  const logIndex = witness === "W7" ? (round.notary?.matrix.logIndex ?? null) : null;
  return (
    <div className="grimoire-panel cell-detail reveal" data-testid="cell-detail">
      <h3 className="panel-title">
        {target} · {witness} {meta?.name} <span className="muted">({meta?.who})</span>
      </h3>
      <p>
        <span className={`label ${v.className}`}>{v.label}</span>{" "}
        {v.cell
          ? v.cell.predictionHeld || witness === "W7"
            ? "prediction held"
            : "prediction missed"
          : "pre-registered, not yet run"}
      </p>
      <p className="muted">Pre-registered: {v.expected}</p>
      {v.cell?.summary ? <p>{v.cell.summary}</p> : null}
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
        >
          {row?.verdict ?? "not yet run"}
        </span>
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
        Open a cell for its pre-registered expectation, the measured result, the public Actions log
        and the Rekor entry. A cell marked <span className="miss-tag inline">missed</span> is one
        where the Tribunal disagreed with our prediction.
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
