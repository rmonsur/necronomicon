"use client";

import { useState } from "react";
import { GHOST_LINES } from "../../components/ghost-lines";
import { useGhostLine } from "../../components/GhostGuide";
import { GrimoirePanel } from "../../components/GrimoirePanel";
import { TabIntro } from "../../components/TabIntro";
import { Hourglass, UnlitCandle, WaxSeal } from "../../components/ReplayArt";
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

/** Render the PoC's source note with its URL as a link. */
function SourceNote({ text }: { text: string }) {
  const parts = text.split(/(https:\/\/\S+?)(?=[\s,)]|$)/);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("https://") ? (
          <a key={i} href={p} target="_blank" rel="noreferrer">
            {p.replace("https://", "")}
          </a>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

/** One line of verdict in plain words, under the measured label. */
function verdictLine(side: "legacy" | "rewrite", cls: string): string | null {
  if (cls === "label-crimson")
    return side === "legacy" ? "The curse landed." : "The rewrite is still cursed.";
  if (cls === "label-emerald")
    return side === "rewrite" ? "The curse is broken." : "Legacy shrugged this one off.";
  return null;
}

/** The measured time, as the PoC reported it. A timed-out run only has the cut-off. */
function measured(o: NonNullable<Outcome>): string {
  if (o.timedOut) return `over ${TIMEOUT_MS.toLocaleString("en-US")} ms`;
  return o.ms > 100 ? `${o.ms.toFixed(0)} ms` : `${o.ms.toFixed(2)} ms`;
}

function describe(
  kind: string,
  o: Outcome,
  pending: boolean,
  waiting = false,
): { text: string; cls: string } {
  if (!o && pending)
    return waiting
      ? { text: "waiting for legacy", cls: "label-muted" }
      : { text: "running…", cls: "label-amber" };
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

type PanelState = "unlit" | "waiting" | "running" | "landed" | "clear" | "other";

function panelState(
  text: { cls: string },
  o: Outcome,
  pending: boolean,
  waiting: boolean,
): PanelState {
  if (!o && pending) return waiting ? "waiting" : "running";
  if (!o) return "unlit";
  if (text.cls === "label-crimson") return "landed";
  if (text.cls === "label-emerald") return "clear";
  return "other";
}

function Panel({
  side,
  state,
  headline,
  detail,
  line,
  testId,
}: {
  side: "legacy" | "rewrite";
  state: PanelState;
  headline: string | null;
  detail: { text: string; cls: string };
  line: string | null;
  testId: string;
}) {
  return (
    <div className={`replay-state replay-${state}`} data-state={state}>
      {state === "unlit" ? (
        <div className="replay-empty">
          <UnlitCandle />
          <span className="muted">
            {side === "legacy"
              ? "The candle is unlit. Fire the PoC to light it."
              : "Nothing to judge until the legacy run finishes."}
          </span>
        </div>
      ) : null}
      {state === "running" || state === "waiting" ? (
        <div className="replay-empty">
          {state === "running" ? <Hourglass /> : <UnlitCandle />}
          <span className="muted">
            {state === "running"
              ? "The hourglass is running. The page may freeze."
              : "Waiting for legacy."}
          </span>
        </div>
      ) : null}
      {headline ? (
        <p className={`curse-title ${state === "landed" ? "curse-landed" : "curse-broken"}`}>
          {state === "clear" && side === "rewrite" ? <WaxSeal /> : null}
          <span data-testid={`${testId}-title`}>{headline}</span>
        </p>
      ) : null}
      <span className={`label ${detail.cls}`} data-testid={testId}>
        {detail.text}
      </span>
      {line ? <p className="verdict-line reveal">{line}</p> : null}
    </div>
  );
}

export default function ReplayPage() {
  const [id, setId] = useState(REPLAY_DATA[0]?.id ?? "");
  const [results, setResults] = useState<Record<string, { legacy: Outcome; rewrite: Outcome }>>({});
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const target = REPLAY_DATA.find((t) => t.id === id);
  useGhostLine(GHOST_LINES.replay);
  if (!target) return <GrimoirePanel title="Exploit Replay">No PoCs configured.</GrimoirePanel>;

  const fire = async (): Promise<void> => {
    setBusy(true);
    setResults((r) => Object.fromEntries(Object.entries(r).filter(([key]) => key !== id)));
    const base = {
      binding: target.binding,
      code: target.code,
      pollutionCheck: target.pollutionCheck,
    };
    const legacy = await runOnce({
      ...base,
      index: target.legacySource,
      modules: target.legacyModules,
    });
    setResults((r) => ({ ...r, [id]: { legacy, rewrite: undefined } }));
    if (describe(target.kind, legacy, false).cls === "label-crimson") {
      setShake(true);
      window.setTimeout(() => setShake(false), 320);
    }
    const rewrite = await runOnce({
      ...base,
      index: target.rewriteIndex,
      impl: target.rewriteImpl,
      modules: target.rewriteModules,
    });
    setResults((r) => ({ ...r, [id]: { legacy, rewrite } }));
    setBusy(false);
  };

  const r = results[id];
  const legacy = describe(target.kind, r?.legacy, busy);
  const rewrite = describe(target.kind, r?.rewrite, busy, !r?.legacy);
  const legacyLine = verdictLine("legacy", legacy.cls);
  const rewriteLine = verdictLine("rewrite", rewrite.cls);
  const legacyState = panelState(legacy, r?.legacy, busy, false);
  const rewriteState = panelState(rewrite, r?.rewrite, busy, !r?.legacy);
  const legacyHeadline =
    legacyState === "landed" && r?.legacy ? `THE CURSE LANDED (${measured(r.legacy)})` : null;
  const rewriteHeadline =
    rewriteState === "clear" && r?.rewrite
      ? `CURSE BROKEN (${measured(r.rewrite)})`
      : rewriteState === "landed" && r?.rewrite
        ? `STILL CURSED (${measured(r.rewrite)})`
        : null;

  return (
    <>
      <TabIntro tab="replay" />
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
        <p className="muted source-note">
          {target.advisory} · source: <SourceNote text={target.source} />
        </p>
        <pre className="json mono">{target.code}</pre>
        <div className="row">
          <button className="btn btn-danger" disabled={busy} onClick={fire} data-testid="fire">
            {busy ? "Running…" : "Fire the PoC"}
          </button>
          {r ? null : (
            <span className="muted">
              The legacy run can freeze its worker for up to {TIMEOUT_MS.toLocaleString("en-US")}{" "}
              ms. That freeze is the vulnerability.
            </span>
          )}
        </div>
      </GrimoirePanel>
      <div className="grid-2 panel-gap" aria-live="polite">
        <GrimoirePanel title={`legacy ${target.package}`} className={shake ? "curse-shake" : ""}>
          <Panel
            side="legacy"
            state={legacyState}
            headline={legacyHeadline}
            detail={legacy}
            line={legacyLine}
            testId="replay-legacy"
          />
        </GrimoirePanel>
        <GrimoirePanel title="resurrected rewrite">
          <Panel
            side="rewrite"
            state={rewriteState}
            headline={rewriteHeadline}
            detail={rewrite}
            line={rewriteLine}
            testId="replay-rewrite"
          />
        </GrimoirePanel>
      </div>
      {target.id === "nth-check" ? (
        <p className="muted panel-gap" data-testid="replay-recorded">
          Recorded in the Tribunal&rsquo;s round 4 run: legacy 2,054 ms, rewrite 1.8 ms. Browser
          timings differ from that run; the numbers above are measured live in your browser.
        </p>
      ) : null}
    </>
  );
}
