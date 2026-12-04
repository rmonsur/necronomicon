"use client";

import { useState } from "react";
import { GHOST_LINES } from "../../components/ghost-lines";
import { useGhostLine } from "../../components/GhostGuide";
import { GrimoirePanel } from "../../components/GrimoirePanel";
import { Gavel } from "../../components/icons";
import { TabIntro } from "../../components/TabIntro";
import { RoundCandle } from "../../components/RoundCandle";
import {
  firstFinding,
  REFUSED_REASON,
  TribunalMatrix,
  type Selection,
} from "../../components/TribunalMatrix";
import { TRIBUNAL_ROUNDS } from "../../generated/data";
import { rekorUrl, WITNESSES, type TribunalRound } from "../../tribunal/types";

/** What each round tested, in the words of README.md. */
const ROUND_KIND: Record<number, { name: string; text: string }> = {
  1: {
    name: "Blind test",
    text: "No external witness had seen the four rewrites. Two of its predictions missed, and both misses were real bugs our own 2,000 trials had not found.",
  },
  2: {
    name: "Repair round",
    text: "Same witnesses, rewrites fixed after round 1. Three of the five cells that turned green were fixed by conforming to witnesses we had already seen, so this round is not blind for them.",
  },
  3: {
    name: "Blind and headless",
    text: "The verdicts were logged in Rekor before word-wrap and nth-check had rewrites. Kiro CLI then wrote both, unattended, in workspaces that could not read the judges.",
  },
  4: {
    name: "Repair round",
    text: "Kiro CLI fixed what round 3 found: the css-select identity check and a bug in its own harness. The nth-check fix conforms to a witness that already failed it, and W3 now installs drop-ins from a packed tarball, so this round is not blind.",
  },
  5: {
    name: "Blind and headless",
    text: "The verdicts were logged in Rekor before d3-color had a rewrite. Kiro CLI then wrote it, unattended. d3-hcg's 24 tests pass on it; d3-color's own suite caught one miss (hex and formatHex must be the same function).",
  },
};

const DEFAULT_ROUND = 3;

function headline(round: TribunalRound): { label: string; value: string }[] {
  const rows = round.matrix?.rows ?? [];
  const external = ["W1", "W2", "W3", "W4", "W5", "W6"];
  let green = 0;
  let red = 0;
  let held = 0;
  let predicted = 0;
  let strangerTests = 0;
  for (const row of rows) {
    for (const w of WITNESSES) {
      const c = row.cells[w.id];
      if (!c || w.id === "W7") continue;
      predicted++;
      if (c.predictionHeld) held++;
      if (external.includes(w.id) && c.observed === "PASS") green++;
      if (external.includes(w.id) && c.observed === "RED") red++;
    }
    const w3 = row.cells["W3"]?.detail as
      { dependents?: { legacy?: { total?: number } }[] } | null | undefined;
    for (const d of w3?.dependents ?? []) strangerTests += d.legacy?.total ?? 0;
  }
  return [
    { label: "packages", value: String(Object.keys(round.preregister.expectations).length) },
    { label: "predictions held", value: rows.length ? `${held} / ${predicted}` : "not run" },
    { label: "external cells green", value: String(green) },
    { label: "honest red cells", value: String(red) },
    { label: "strangers' tests run", value: strangerTests.toLocaleString("en-US") },
  ];
}

function Guide({ round, onOpen }: { round: TribunalRound; onOpen: (s: Selection) => void }) {
  const finding = firstFinding(round);
  if (!finding) {
    return (
      <p className="guide muted">
        The witnesses have not spoken yet. This round is pre-registered and waits for its run.
      </p>
    );
  }
  const witness = WITNESSES.find((w) => w.id === finding.witness);
  const label = `${finding.target} · ${finding.witness} ${witness?.name ?? ""}`;
  return (
    <p className="guide">
      {finding.kind === "miss"
        ? "Start where we were wrong. "
        : "Every prediction held. Start with a red cell. "}
      <button className="btn btn-guide" data-testid="guide-open" onClick={() => onOpen(finding)}>
        Open {label}
      </button>
    </p>
  );
}

/** The Clerk's line for what is open: a refused package, a missed prediction, a red cell. */
function ghostLine(round: TribunalRound, selected: Selection | undefined): string {
  if (!selected) return GHOST_LINES.matrix;
  const refused = REFUSED_REASON[selected.target];
  const row = round.matrix?.rows.find((r) => r.target === selected.target);
  if (refused && row?.verdict.startsWith("REFUSED")) return refused;
  const cell = row?.cells[selected.witness];
  if (cell && !cell.predictionHeld && selected.witness !== "W7") return GHOST_LINES.missed;
  if (cell?.observed === "RED") return GHOST_LINES.redCell;
  return GHOST_LINES.matrix;
}

function utcTime(seconds: number): string {
  return new Date(seconds * 1000).toISOString().slice(11, 19);
}

export default function TribunalPage() {
  const ran = TRIBUNAL_ROUNDS.filter((r) => r.matrix);
  const latest = ran[ran.length - 1] ?? TRIBUNAL_ROUNDS[TRIBUNAL_ROUNDS.length - 1];
  // Round 3 is the default: the blind round where css-select caught the rewrite.
  const [roundNo, setRoundNo] = useState<number | undefined>(
    TRIBUNAL_ROUNDS.some((r) => r.round === DEFAULT_ROUND && r.matrix)
      ? DEFAULT_ROUND
      : latest?.round,
  );
  const [selected, setSelected] = useState<Selection | undefined>();
  const round = TRIBUNAL_ROUNDS.find((r) => r.round === roundNo) ?? latest;
  useGhostLine(round ? ghostLine(round, selected) : null);

  if (!round) {
    return (
      <GrimoirePanel title="The Tribunal">No round has been pre-registered yet.</GrimoirePanel>
    );
  }
  const kind = ROUND_KIND[round.round];

  return (
    <>
      <TabIntro tab="tribunal" />
      <GrimoirePanel title="The Tribunal" icon={<Gavel size={22} />}>
        <p className="lede">
          Necronomicon rewrites abandoned npm packages that have a known CVE. It may not write,
          choose or tune anything that decides whether a rewrite passes. Seven witnesses it did not
          write grade every package, and every verdict is predicted and logged in Sigstore Rekor
          before the witnesses run.
        </p>
        <div className="controls round-picker" role="group" aria-label="Round">
          {TRIBUNAL_ROUNDS.map((r) => (
            <button
              key={r.round}
              className="chip"
              aria-pressed={r.round === round.round}
              data-testid={`round-${r.round}`}
              onClick={() => {
                setRoundNo(r.round);
                setSelected(undefined);
              }}
            >
              <RoundCandle repair={ROUND_KIND[r.round]?.name === "Repair round"} />
              Round {r.round}
              {ROUND_KIND[r.round] ? (
                <span className="chip-badge">{ROUND_KIND[r.round]?.name}</span>
              ) : null}
              {r.round === DEFAULT_ROUND ? (
                <span className="chip-badge">the css-select catch</span>
              ) : null}
              {r.matrix ? null : <span className="chip-badge">not yet run</span>}
            </button>
          ))}
        </div>
        {kind ? (
          <p className="round-kind" data-testid="round-kind">
            <strong>{kind.name}.</strong> {kind.text}
          </p>
        ) : null}
        <dl className="stats" data-testid="headline">
          {headline(round).map((s) => (
            <div key={s.label} className="stat">
              <dt className="stat-label">{s.label}</dt>
              <dd className="stat-value mono">{s.value}</dd>
            </div>
          ))}
        </dl>
        <Guide round={round} onOpen={setSelected} />
      </GrimoirePanel>

      <GrimoirePanel title={`Round ${round.round} matrix`} className="matrix-panel">
        <TribunalMatrix round={round} selected={selected} onSelect={setSelected} />
      </GrimoirePanel>

      <div className="grid-2 panel-gap">
        <GrimoirePanel title="W7 · The Notary">
          {round.notary ? (
            <ul className="plain">
              {round.preregister.blind && round.notary.preregister.integratedTime ? (
                <li className="sealed-line" data-testid="notary-sealed">
                  <strong>
                    Sealed {utcTime(round.notary.preregister.integratedTime)} UTC, before the
                    rewrite existed
                  </strong>{" "}
                  (
                  <a
                    href={rekorUrl(round.notary.preregister.logIndex) ?? "#"}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Rekor logIndex {round.notary.preregister.logIndex}
                  </a>
                  )
                </li>
              ) : null}
              <li>
                Pre-registration signed and logged:{" "}
                <a
                  href={rekorUrl(round.notary.preregister.logIndex) ?? "#"}
                  target="_blank"
                  rel="noreferrer"
                >
                  Rekor {round.notary.preregister.logIndex}
                </a>{" "}
                at{" "}
                <time className="mono">
                  {round.notary.preregister.integratedTime
                    ? new Date(round.notary.preregister.integratedTime * 1000)
                        .toISOString()
                        .replace("T", " ")
                        .replace(".000Z", " UTC")
                    : "?"}
                </time>
              </li>
              <li>
                Matrix signed and logged:{" "}
                <a
                  href={rekorUrl(round.notary.matrix.logIndex) ?? "#"}
                  target="_blank"
                  rel="noreferrer"
                >
                  Rekor {round.notary.matrix.logIndex}
                </a>
              </li>
              <li>
                Public run:{" "}
                <a href={round.notary.runUrl} target="_blank" rel="noreferrer">
                  {round.notary.runUrl.replace("https://github.com/", "")}
                </a>
              </li>
            </ul>
          ) : (
            <p className="muted">
              This round has not run yet. Its pre-registration is committed in git.
            </p>
          )}
        </GrimoirePanel>
        <GrimoirePanel title="Stranger-to-Scar">
          {round.preregister.strangerToScar?.length ? (
            <ul className="plain">
              {round.preregister.strangerToScar.map((s) => (
                <li key={s.scar}>
                  <strong className="mono">{s.scar}</strong>: found by {s.foundBy}; {s.change}.
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">
              Findings from this round become locked scars and are judged in the next round. No
              witness is changed to make a cell pass.
            </p>
          )}
        </GrimoirePanel>
      </div>
    </>
  );
}
