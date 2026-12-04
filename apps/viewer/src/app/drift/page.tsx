"use client";

import {
  applySymbols,
  decideGate,
  extractSymbols,
  renderQuarantine,
  supersede,
  type NecroMap,
} from "@necro/core";
import { useEffect, useMemo, useState } from "react";
import { useTarget } from "../../components/AppShell";
import { GrimoirePanel } from "../../components/GrimoirePanel";
import { TabIntro } from "../../components/TabIntro";
import { MAP_DATA, TARGET_DATA } from "../../generated/data";
import type { TargetKey } from "../../sandbox/types";

const EDITS: Record<TargetKey, { flexible: [string, string]; locked: [string, string] }> = {
  optimist: {
    flexible: ["Number.isNaN(num) ? value : num", "Number.isNaN(num) ? value : num + 0"],
    locked: ["FORBIDDEN_SEGMENTS.has(segment)", "false"],
  },
  jsonselect: {
    flexible: ['g[5] === "odd" ? 1 : 0', 'g[5] === "odd" ? 0 : 1'],
    locked: ['if (value === null) return "null";', ""],
  },
};

function mapFor(modernPath: string): NecroMap {
  const requirements = MAP_DATA.requirements.filter((r) =>
    r.anchors.some((a) => a.file === modernPath),
  );
  return { version: 1, requirements, scars: MAP_DATA.scars };
}

export default function DriftPage() {
  const { target } = useTarget();
  const data = TARGET_DATA[target];
  const baseline = useMemo(() => mapFor(data.modernPath), [data.modernPath]);
  const [source, setSource] = useState<string>(data.modernSource);
  const [superseded, setSuperseded] = useState<NecroMap | undefined>();

  useEffect(() => {
    setSource(TARGET_DATA[target].modernSource);
    setSuperseded(undefined);
  }, [target]);

  const evaluation = useMemo(() => {
    const started = performance.now();
    const symbols = extractSymbols(data.modernPath, source);
    const map = applySymbols(superseded ?? baseline, data.modernPath, symbols);
    return { map, symbols, elapsedMs: performance.now() - started };
  }, [source, baseline, superseded, data.modernPath]);

  const gate = decideGate(evaluation.map, []);
  const drifted = evaluation.map.requirements.filter(
    (r) => r.status === "suspect" || r.status === "orphaned",
  );
  const quarantine = renderQuarantine(evaluation.map);

  const apply = (pair: [string, string]): void => {
    if (source.includes(pair[0])) setSource(source.split(pair[0]).join(pair[1]));
  };

  const retire = (id: string): void => {
    const symbols = new Map([[data.modernPath, evaluation.symbols]]);
    const result = supersede(evaluation.map, id, {
      reason: "accepted in viewer",
      at: new Date().toISOString().slice(0, 10),
      currentSymbols: symbols,
      replacementText: "re-bound to the edited implementation",
    });
    if (result.ok) setSuperseded(result.value);
  };

  return (
    <>
      <TabIntro tab="drift" />
      <GrimoirePanel title="Quick simulate">
        <div className="controls">
          <button
            className="btn btn-amber"
            data-testid="edit-flexible"
            onClick={() => apply(EDITS[target].flexible)}
          >
            Edit Flexible Helper (soft drift)
          </button>
          <button
            className="btn btn-danger"
            data-testid="edit-locked"
            onClick={() => apply(EDITS[target].locked)}
          >
            Edit Locked Scar (hard gate)
          </button>
          <button
            className="btn"
            data-testid="edit-whitespace"
            onClick={() => setSource(`\n\n  ${source.replace("function ", "function  ")}\n\n`)}
          >
            Whitespace-only edit
          </button>
          <button
            className="btn"
            data-testid="reset"
            onClick={() => {
              setSource(data.modernSource);
              setSuperseded(undefined);
            }}
          >
            Reset
          </button>
        </div>
      </GrimoirePanel>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <GrimoirePanel title={`modern/src/${data.modernFile} (live)`}>
          <textarea
            className="editor"
            data-testid="drift-editor"
            spellCheck={false}
            aria-label="Live source"
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />
        </GrimoirePanel>

        <GrimoirePanel title="Hook execution trace" testId="trace-panel">
          <div className="trace mono" data-testid="trace-record">
            PostFileSave necro record {data.modernPath}
            {"\n"} elapsed{" "}
            {/* Measured at build time on the server and again in the browser, so it differs. */}
            <span suppressHydrationWarning>{evaluation.elapsedMs.toFixed(1)}</span>ms exit 0
            quarantine.md updated
          </div>
          {gate.exitCode === 2 ? (
            <div className="hard-gate" data-testid="hard-gate" role="alert">
              <strong>HARD GATE — EXIT 2 BLOCKED</strong>
              {gate.reasons.map((r, i) =>
                r.kind === "locked-breach" ? (
                  <div key={i}>
                    ✕ {r.requirementId} locked by {r.scarId ?? "scar"}: {r.symbols.join(", ")}
                  </div>
                ) : null,
              )}
            </div>
          ) : (
            <div className="trace mono" data-testid="trace-gate">
              PreTaskExec necro gate{"\n"} exit 0{" "}
              {drifted.length > 0 ? "(soft drift quarantined)" : "(all bound)"}
            </div>
          )}
          {drifted
            .filter((r) => !r.locked)
            .map((r) => (
              <div key={r.id} className="quarantined-clause" data-testid="quarantined">
                <div className="row">
                  <span className="label label-amber">QUARANTINED · exit 0</span>
                  <strong className="mono">{r.id}</strong>
                </div>
                <div>{r.text}</div>
                <button
                  className="btn btn-amber"
                  data-testid={`supersede-${r.id}`}
                  onClick={() => retire(r.id)}
                >
                  1-Click Supersede
                </button>
              </div>
            ))}
          <h3 className="panel-title" style={{ marginTop: 12 }}>
            quarantine.md
          </h3>
          <pre className="trace mono" data-testid="quarantine-md">
            {quarantine}
          </pre>
          <p className="muted">
            necronomicon-crew dock: collisions 0. The companion necronomicon-crew repo checks
            parallel git worktrees for collisions.
          </p>
        </GrimoirePanel>
      </div>
    </>
  );
}
