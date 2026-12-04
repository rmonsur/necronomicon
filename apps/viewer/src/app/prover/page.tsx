"use client";

import { useEffect, useState } from "react";
import { useTarget } from "../../components/AppShell";
import { CodeView } from "../../components/CodeView";
import { GrimoirePanel } from "../../components/GrimoirePanel";
import { TabIntro } from "../../components/TabIntro";
import { SigilBadge } from "../../components/SigilBadge";
import { TARGET_DATA } from "../../generated/data";
import { runInWorker } from "../../sandbox/client";
import { applyInjection, INJECTIONS } from "../../sandbox/injections";
import type { RunResponse } from "../../sandbox/types";

const TRIALS = 1000;
const SEED = 20261129;
const TODAY = new Date().toISOString().slice(0, 10);

function Banner({ result, running }: { result: RunResponse | undefined; running: boolean }) {
  if (running) {
    return <p className="result-banner idle">Running {TRIALS.toLocaleString("en-US")} trials…</p>;
  }
  if (!result)
    return (
      <p className="result-banner idle" data-testid="banner">
        No trials run yet
      </p>
    );
  if (result.verdict === "VERIFIED_EQUIVALENT") {
    const n = result.trials.toLocaleString("en-US");
    return (
      <p className="result-banner proven" data-testid="banner">
        {n} / {n} PROVEN in {result.elapsedMs}ms
      </p>
    );
  }
  if (result.verdict === "FAILED") {
    return (
      <p className="result-banner failed" data-testid="banner">
        FAILED AT TRIAL #{result.failedAtTrial} ({result.elapsedMs}ms)
      </p>
    );
  }
  const label =
    result.verdict === "REJECTED_FIREWALL" ? "CLEAN-ROOM FIREWALL REJECTED" : "COMPILE ERROR";
  return (
    <p className="result-banner failed" data-testid="banner">
      {label}
    </p>
  );
}

export default function ProverPage() {
  const { target } = useTarget();
  const data = TARGET_DATA[target];
  const [source, setSource] = useState<string>(data.modernSource);
  const [draft, setDraft] = useState<"Draft 2" | "Draft 1" | "edited">("Draft 2");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RunResponse | undefined>();
  const [stale, setStale] = useState(false);

  useEffect(() => {
    setSource(TARGET_DATA[target].modernSource);
    setDraft("Draft 2");
    setResult(undefined);
    setStale(false);
  }, [target]);

  const edit = (next: string, label: typeof draft): void => {
    setSource(next);
    setDraft(label);
    if (result) setStale(true);
    setResult(undefined);
  };

  const run = async (): Promise<void> => {
    setRunning(true);
    setStale(false);
    setResult(await runInWorker({ target, source, trials: TRIALS, seed: SEED, today: TODAY }));
    setRunning(false);
  };

  const proven = result?.verdict === "VERIFIED_EQUIVALENT";
  const failed = result !== undefined && !proven;

  return (
    <>
      <TabIntro tab="prover" />
      <GrimoirePanel title="Break the rewrite: you vs. necro-adversary" className="controls-panel">
        <div className="controls">
          <button
            className="btn"
            data-testid="load-draft-1"
            onClick={() => edit(data.draft1Source, "Draft 1")}
          >
            Load Draft 1 (Naive AI Rewrite)
          </button>
          <button
            className="btn"
            data-testid="load-draft-2"
            onClick={() => edit(data.modernSource, "Draft 2")}
          >
            Load Draft 2 (Scar-Verified)
          </button>
          <button
            className="btn btn-primary"
            data-testid="run-trials"
            disabled={running}
            onClick={run}
          >
            Run {TRIALS.toLocaleString("en-US")} Differential Trials
          </button>
        </div>
        <div className="controls" aria-label="Inject historical bug">
          {INJECTIONS[target].map((inj) => (
            <button
              key={inj.id}
              className="btn btn-danger"
              data-testid={`inject-${inj.id}`}
              onClick={() => edit(applyInjection(source, inj), "edited")}
            >
              [ {inj.label} ]
            </button>
          ))}
        </div>
      </GrimoirePanel>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <GrimoirePanel title={`modern/src/${data.modernFile} (${draft})`}>
          <textarea
            className="editor"
            data-testid="editor"
            spellCheck={false}
            aria-label="Editable modern source"
            value={source}
            onChange={(e) => edit(e.target.value, "edited")}
          />
        </GrimoirePanel>

        <GrimoirePanel title="Differential oracle output" testId="oracle-panel">
          <Banner result={result} running={running} />
          {stale ? (
            <p className="muted">Source edited since the last run. Run trials again.</p>
          ) : null}
          <div className="row">
            <span className="label label-muted" data-testid="firewall">
              Clean-room firewall:{" "}
              {result ? `${result.firewallImports} legacy import(s)` : "not run"}
            </span>
            <span
              className={`label ${proven ? "label-emerald" : "label-amber"}`}
              data-testid="legacy-state"
            >
              legacy/ {proven ? "DISPOSED" : "ORACLE ONLY"}
            </span>
            {failed && result?.scarId ? (
              <span className="label label-crimson" data-testid="violated-scar">
                Violated scar: {result.scarId}
              </span>
            ) : null}
          </div>

          {result?.message ? <pre className="json crimson">{result.message}</pre> : null}
          {result?.verdict === "FAILED" ? (
            <>
              <p className="muted">Shrunk counterexample</p>
              <pre className="json crimson mono reveal" data-testid="counterexample">
                {JSON.stringify(result.counterexample, null, 2)}
              </pre>
              <SigilBadge state="failed" />
            </>
          ) : null}
          {proven && result ? (
            <>
              <SigilBadge
                state="proven"
                trials={result.trials}
                hash={
                  result.receipt?.split("\n").at(-2)?.replace("sha256: ", "") ?? result.modernSha256
                }
              />
              {result.receipt ? (
                <pre className="receipt mono" data-testid="receipt">
                  {result.receipt}
                </pre>
              ) : null}
            </>
          ) : null}
        </GrimoirePanel>
      </div>

      <GrimoirePanel title={`legacy/src/${data.legacyFile} (${data.legacyYear}, unmodified)`}>
        <details>
          <summary className={proven ? "disposed" : ""}>
            {proven
              ? "DISPOSED: kept only as the differential oracle"
              : "ORACLE ONLY: show legacy source"}
          </summary>
          <CodeView source={data.legacySource} />
        </details>
      </GrimoirePanel>
    </>
  );
}
