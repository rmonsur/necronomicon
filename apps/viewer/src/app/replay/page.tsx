"use client";

import { useState } from "react";
import { GrimoirePanel } from "../../components/GrimoirePanel";
import { REPLAY_DATA } from "../../generated/data";
import type { ReplayRequest, ReplayResponse } from "../../sandbox/replay-worker";

const TIMEOUT_MS = 3000;

type Outcome = (ReplayResponse & { timedOut?: boolean }) | undefined;

function runOnce(req: ReplayRequest): Promise<ReplayResponse & { timedOut?: boolean }> {
  return new Promise((resolve) => {
    const worker = new Worker(new URL("../../sandbox/replay-worker.ts", import.meta.url), {
      type: "module",
    });
    const timer = setTimeout(() => {
      worker.terminate();
      resolve({ ms: TIMEOUT_MS, polluted: false, timedOut: true });
    }, TIMEOUT_MS);
    worker.onmessage = (e: MessageEvent<ReplayResponse>) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(e.data);
    };
    worker.onerror = (e) => {
      clearTimeout(timer);
      worker.terminate();
      resolve({ ms: 0, polluted: false, error: e.message });
    };
    worker.postMessage(req);
  });
}

function describe(kind: string, o: Outcome): { text: string; cls: string } {
  if (!o) return { text: "not run", cls: "label-muted" };
  if (o.error) return { text: `error: ${o.error}`, cls: "label-amber" };
  if (o.timedOut)
    return {
      text: `over ${TIMEOUT_MS.toLocaleString("en-US")} ms (worker terminated)`,
      cls: "label-crimson",
    };
  if (kind === "pollution") {
    return o.polluted
      ? { text: `POLLUTED in ${o.ms.toFixed(2)} ms`, cls: "label-crimson" }
      : { text: `no pollution (${o.ms.toFixed(2)} ms)`, cls: "label-emerald" };
  }
  return o.ms > 100
    ? { text: `${o.ms.toFixed(0)} ms (CPU stalled)`, cls: "label-crimson" }
    : { text: `${o.ms.toFixed(2)} ms`, cls: "label-emerald" };
}

export default function ReplayPage() {
  const [id, setId] = useState(REPLAY_DATA[0]?.id ?? "");
  const [results, setResults] = useState<Record<string, { legacy: Outcome; rewrite: Outcome }>>({});
  const [busy, setBusy] = useState(false);
  const target = REPLAY_DATA.find((t) => t.id === id);
  if (!target) return <GrimoirePanel title="Exploit Replay">No PoCs configured.</GrimoirePanel>;

  const fire = async (): Promise<void> => {
    setBusy(true);
    const base = {
      binding: target.binding,
      code: target.code,
      pollutionCheck: target.pollutionCheck,
    };
    const legacy = await runOnce({ ...base, index: target.legacySource });
    setResults((r) => ({ ...r, [id]: { legacy, rewrite: undefined } }));
    const rewrite = await runOnce({
      ...base,
      index: target.rewriteIndex,
      impl: target.rewriteImpl,
    });
    setResults((r) => ({ ...r, [id]: { legacy, rewrite } }));
    setBusy(false);
  };

  const r = results[id];
  const legacy = describe(target.kind, r?.legacy);
  const rewrite = describe(target.kind, r?.rewrite);

  return (
    <>
      <GrimoirePanel title="Exploit Replay: the curse fires, the curse is broken">
        <p>
          The published proof of concept, run verbatim in your browser against the unmodified legacy
          package and then against the resurrected rewrite. Each run uses a fresh Web Worker, and
          the legacy run is cut off after {TIMEOUT_MS.toLocaleString("en-US")} ms.
        </p>
        <div className="controls" role="group" aria-label="Package">
          {REPLAY_DATA.map((t) => (
            <button
              key={t.id}
              className="chip"
              aria-pressed={t.id === id}
              data-testid={`replay-${t.id}`}
              onClick={() => setId(t.id)}
            >
              {t.package}
            </button>
          ))}
        </div>
        <p className="muted">
          {target.advisory} · source: {target.source}
        </p>
        <pre className="json mono">{target.code}</pre>
        <button className="btn btn-danger" disabled={busy} onClick={fire} data-testid="fire">
          {busy ? "Running…" : "Fire the PoC"}
        </button>
      </GrimoirePanel>
      <div className="grid-2" style={{ marginTop: 16 }}>
        <GrimoirePanel title={`legacy ${target.package}`}>
          <span className={`label ${legacy.cls}`} data-testid="replay-legacy">
            {legacy.text}
          </span>
        </GrimoirePanel>
        <GrimoirePanel title="resurrected rewrite">
          <span className={`label ${rewrite.cls}`} data-testid="replay-rewrite">
            {rewrite.text}
          </span>
        </GrimoirePanel>
      </div>
    </>
  );
}
