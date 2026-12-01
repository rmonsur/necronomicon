"use client";

import { useState } from "react";
import { GrimoirePanel } from "../components/GrimoirePanel";
import { TribunalMatrix } from "../components/TribunalMatrix";
import { TRIBUNAL_ROUNDS } from "../generated/data";
import { rekorUrl, type TribunalRound } from "../tribunal/types";

function headline(round: TribunalRound): { label: string; value: string }[] {
  const rows = round.matrix?.rows ?? [];
  const external = ["W1", "W2", "W3", "W4", "W5", "W6"];
  let green = 0;
  let red = 0;
  let strangerTests = 0;
  let worldInputs = 0;
  for (const row of rows) {
    for (const w of external) {
      const c = row.cells[w];
      if (c?.observed === "PASS") green++;
      if (c?.observed === "RED") red++;
    }
    const w3 = row.cells["W3"]?.detail as
      { dependents?: { legacy?: { total?: number } }[] } | null | undefined;
    for (const d of w3?.dependents ?? []) strangerTests += d.legacy?.total ?? 0;
    const w4 = row.cells["W4"]?.detail as { n?: number } | null | undefined;
    worldInputs += w4?.n ?? 0;
  }
  return [
    { label: "packages judged", value: String(Object.keys(round.preregister.expectations).length) },
    { label: "external witnesses", value: "7" },
    { label: "strangers' tests run", value: strangerTests.toLocaleString("en-US") },
    { label: "real-world inputs", value: worldInputs.toLocaleString("en-US") },
    { label: "external cells green", value: String(green) },
    { label: "honest red cells", value: String(red) },
  ];
}

export default function TribunalPage() {
  const ran = TRIBUNAL_ROUNDS.filter((r) => r.matrix);
  const latest = ran[ran.length - 1] ?? TRIBUNAL_ROUNDS[TRIBUNAL_ROUNDS.length - 1];
  const [roundNo, setRoundNo] = useState<number | undefined>(latest?.round);
  const round = TRIBUNAL_ROUNDS.find((r) => r.round === roundNo) ?? latest;

  if (!round) {
    return (
      <GrimoirePanel title="The Tribunal">No round has been pre-registered yet.</GrimoirePanel>
    );
  }

  return (
    <>
      <GrimoirePanel title="The Tribunal">
        <p className="lede">
          Necronomicon writes the rewrite. It may not write, choose or tune anything that decides
          whether the rewrite passes. Seven witnesses it did not write grade every package, and
          every verdict is predicted, committed and logged in Sigstore Rekor before the witnesses
          run.
        </p>
        <div className="stats" data-testid="headline">
          {headline(round).map((s) => (
            <div key={s.label} className="stat">
              <div className="stat-value mono">{s.value}</div>
              <div className="stat-label">{s.label}</div>
            </div>
          ))}
        </div>
        <div className="controls" role="group" aria-label="Round">
          {TRIBUNAL_ROUNDS.map((r) => (
            <button
              key={r.round}
              className="chip"
              aria-pressed={r.round === round.round}
              data-testid={`round-${r.round}`}
              onClick={() => setRoundNo(r.round)}
            >
              Round {r.round} {r.matrix ? "" : "(pre-registered, not yet run)"}
            </button>
          ))}
        </div>
      </GrimoirePanel>

      <GrimoirePanel title={`Round ${round.round} matrix`} className="matrix-panel">
        <TribunalMatrix round={round} />
      </GrimoirePanel>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <GrimoirePanel title="W7 · The Notary">
          {round.notary ? (
            <ul className="plain">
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
                {round.notary.preregister.integratedTime
                  ? new Date(round.notary.preregister.integratedTime * 1000).toISOString()
                  : "?"}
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
