"use client";

import { useEffect, useRef } from "react";
import { WITNESSES, type TribunalRound } from "../tribunal/types";
import { Skull } from "./icons";
import { REFUSED_REASON, SealIcon, TribunalCard, verdictClass, view } from "./TribunalCard";

export { REFUSED_REASON } from "./TribunalCard";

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
          {row?.verdict.startsWith("REFUSED") ? (
            <Skull className="verdict-skull" size={16} />
          ) : null}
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
          <TribunalCard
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
