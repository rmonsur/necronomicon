"use client";

import { useEffect, useState } from "react";
import { GHOST_LINES } from "./ghost-lines";
import { useGhostLine } from "./GhostGuide";
import { GrimoirePanel } from "./GrimoirePanel";
import { Coffin } from "./icons";
import { TabIntro } from "./TabIntro";
import { loadStuckList, type StuckLoad } from "../stuck/load";
import { judgedRows, necroResult } from "../stuck/judged";
import { isUseOfficial, officialRed, type StuckRow } from "../stuck/types";

const CENSUS_URL = "https://github.com/rmonsur/necronomicon/blob/main/docs/stuck-list.md";

function CopyRerun({ command }: { command: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(command);
      setState("copied");
    } catch {
      setState("failed");
    }
    window.setTimeout(() => setState("idle"), 2000);
  };
  return (
    <button type="button" className="btn btn-small" data-testid="copy-rerun" onClick={copy}>
      {state === "copied" ? "Copied" : state === "failed" ? "Copy failed: select the text" : "Copy"}
    </button>
  );
}

/**
 * Caveats a generated row cannot carry, keyed by package@legacy. The census scripts are hashed
 * in tribunal/census/preregister.json, so these live here and in docs/evidence-register.md (C1).
 */
const ROW_CAVEATS: Readonly<Record<string, string>> = {
  "d3-color@1.4.1":
    "Stuck only on Node 22.11, the version the census pins. On Node 24 the official fix passes all 79 of d3-hcg's tests, because newer Node can require() ES modules.",
};

function sourceLabel(source: string): string {
  if (source === "local")
    return "source: local (measured on one machine, not yet reproduced by CI)";
  if (source.startsWith("ci:")) return `source: CI run ${source.slice(3)}`;
  return `source: ${source}`;
}

function NecroCount({ row }: { row: StuckRow }) {
  const result = necroResult(row);
  // Only judged rows reach the page (judgedRows), so a row without a result shows nothing here.
  if (!result) return null;
  return (
    <div className="stuck-count" data-testid={`stuck-necro-${row.id}`}>
      <span className="stat-label">Necronomicon rewrite (round {result.round})</span>
      <span className="stuck-number num-green">{result.pass.toLocaleString("en-US")} green</span>
      <span className="muted">of {result.of.toLocaleString("en-US")}</span>
    </div>
  );
}

/** The census caveat and the Tribunal note a generated row cannot carry. */
function RowNotes({ row }: { row: StuckRow }) {
  const caveat = ROW_CAVEATS[`${row.package}@${row.legacy}`];
  const judgedNote = necroResult(row)?.note;
  return (
    <>
      {caveat ? (
        <p className="stuck-plain" data-testid={`stuck-caveat-${row.id}`}>
          Caveat: {caveat}
        </p>
      ) : null}
      {judgedNote ? (
        <p className="stuck-plain" data-testid={`stuck-judged-${row.id}`}>
          {judgedNote}
        </p>
      ) : null}
    </>
  );
}

function Row({ row, onHover }: { row: StuckRow; onHover: (line: string | null) => void }) {
  const official = isUseOfficial(row);
  const line = official ? GHOST_LINES.useOfficial : null;
  const red = officialRed(row);
  return (
    <article
      className={`stuck-row ${official ? "stuck-neutral" : "stuck-stuck"}`}
      data-testid={`stuck-row-${row.id}`}
      onPointerEnter={() => onHover(line)}
      onPointerLeave={() => onHover(null)}
      onFocus={() => onHover(line)}
      onBlur={() => onHover(null)}
    >
      <header className="stuck-head">
        <h3 className="stuck-title">
          <span className="mono">{row.package}</span>{" "}
          <span className="muted mono">
            {row.legacy} → {row.officialFix}
          </span>
        </h3>
        <span
          className={`label ${official ? "label-muted" : "label-crimson"}`}
          data-testid={`stuck-verdict-${row.id}`}
        >
          {official ? "◇ USE OFFICIAL FIX" : "✕ STUCK"}
        </span>
      </header>
      <p className="muted stuck-dependent">
        Judged by <span className="mono">{row.dependent.name}</span>{" "}
        <span className="mono">{row.dependent.tag}</span>&rsquo;s own{" "}
        {row.dependent.tests.toLocaleString("en-US")} tests ·{" "}
        {row.weeklyDownloads.toLocaleString("en-US")} weekly downloads
      </p>
      <div className="stuck-versus">
        <div className="stuck-count" data-testid={`stuck-official-${row.id}`}>
          <span className="stat-label">Official fix {row.officialFix}</span>
          <span className={`stuck-number ${red > 0 ? "num-red" : "num-neutral"}`}>
            {red > 0
              ? `${red.toLocaleString("en-US")} red`
              : `${row.officialPass.toLocaleString("en-US")} green`}
          </span>
          <span className="muted">
            {row.officialPass.toLocaleString("en-US")} pass, {row.officialFail} fail
          </span>
        </div>
        <NecroCount row={row} />
      </div>
      {official ? (
        <p className="stuck-plain">
          The official fix passes every one of {row.dependent.name}&rsquo;s tests. Upgrade{" "}
          <span className="mono">
            {row.package}@{row.officialFix}
          </span>
          . No rewrite needed.
        </p>
      ) : row.firstError ? (
        <p className="stuck-plain">
          First error: <code className="mono">{row.firstError}</code>
        </p>
      ) : null}
      <RowNotes row={row} />
      <details className="stuck-rerun">
        <summary>Rerun it yourself</summary>
        <pre className="json mono" data-testid={`stuck-rerun-${row.id}`}>
          {row.rerun}
        </pre>
        <CopyRerun command={row.rerun} />
      </details>
      <p className="muted stuck-source" data-testid={`stuck-source-${row.id}`}>
        {sourceLabel(row.source)}
      </p>
    </article>
  );
}

export function StuckList() {
  const [load, setLoad] = useState<StuckLoad | undefined>();
  const [hover, setHover] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void loadStuckList().then((result) => {
      if (live) setLoad(result);
    });
    return () => {
      live = false;
    };
  }, []);
  useGhostLine(hover ?? GHOST_LINES.stuck);

  return (
    <>
      <TabIntro tab="stuck" />
      <GrimoirePanel title="The Stuck List" icon={<Coffin size={22} />}>
        <p className="lede">
          Some security fixes break the code that depends on them. Each row below runs a
          dependent&rsquo;s own tests against the official fix, then against the Necronomicon
          rewrite. Where the official fix passes, the row says so: use it.
        </p>
        <p className="muted" data-testid="stuck-scope">
          This page shows the pairs where a Necronomicon rewrite was judged on the same
          dependent&rsquo;s tests; the full census (10 pairs, every row, misses and exclusions) is
          in <a href={CENSUS_URL}>docs/stuck-list.md</a>.
        </p>
        {load === undefined ? (
          <p className="muted" role="status">
            Reading the list…
          </p>
        ) : null}
        {load?.problem ? (
          <p className="stuck-problem" role="alert" data-testid="stuck-problem">
            {load.problem} Showing the locally measured rows instead.
          </p>
        ) : null}
        {load?.from === "fixture" ? (
          <p className="muted" data-testid="stuck-fixture-note">
            These rows were measured locally and are labelled &ldquo;local&rdquo;. They become
            census rows only after the pre-registered CI run reproduces them.
          </p>
        ) : null}
      </GrimoirePanel>
      {load && judgedRows(load.rows).length === 0 ? (
        <p className="muted" data-testid="stuck-empty">
          No pair has a judged Necronomicon rewrite yet. See the full census in{" "}
          <a href={CENSUS_URL}>docs/stuck-list.md</a>.
        </p>
      ) : null}
      <div className="stuck-rows">
        {judgedRows(load?.rows ?? []).map((row) => (
          <Row key={row.id} row={row} onHover={setHover} />
        ))}
      </div>
    </>
  );
}
