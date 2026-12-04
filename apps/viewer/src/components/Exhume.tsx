"use client";

import type { ImpurityFinding, SymbolRecord } from "@necro/core";
import { useState, type FormEvent } from "react";
import { GHOST_LINES } from "./ghost-lines";
import { useGhostLine } from "./GhostGuide";
import { GrimoirePanel } from "./GrimoirePanel";
import { Shovel, Tombstone } from "./icons";
import { TabIntro } from "./TabIntro";
import { exhumePackage, FetchStepError, type ExhumedPackage } from "../exhume/fetch";

interface Analysis {
  pkg: ExhumedPackage;
  symbols: SymbolRecord[];
  impurity: ImpurityFinding[];
  elapsedMs: number;
}

const EXAMPLES = ["minimist@1.2.5", "path-to-regexp@0.1.7", "qs@6.5.2", "node-uuid@1.4.8"];

export function Exhume() {
  const [spec, setSpec] = useState("minimist@1.2.5");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [result, setResult] = useState<Analysis | undefined>();
  useGhostLine(
    error?.startsWith("registry") && !error.includes("npm has no package named")
      ? GHOST_LINES.registryError
      : null,
  );

  const run = async (value: string): Promise<void> => {
    setBusy(true);
    setError(undefined);
    setResult(undefined);
    try {
      // @necro/core carries the TypeScript compiler (about 1 MB). Load it on the first run, not
      // with the home page.
      const [pkg, { detectImpurity, extractSymbols }] = await Promise.all([
        exhumePackage(value),
        import("@necro/core"),
      ]);
      const started = performance.now();
      const symbols = extractSymbols(pkg.mainFile, pkg.source);
      const impurity = detectImpurity(pkg.source, pkg.mainFile);
      setResult({ pkg, symbols, impurity, elapsedMs: performance.now() - started });
    } catch (e) {
      setError(
        e instanceof FetchStepError
          ? `${e.step} request failed: ${e.message}`
          : e instanceof Error
            ? e.message
            : String(e),
      );
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    void run(spec);
  };

  return (
    <>
      <GrimoirePanel className="exhume-hero">
        <h2 className="exhume-title" data-testid="exhume-title">
          <Tombstone className="heading-icon" size={40} />
          Try any npm package
        </h2>
        <TabIntro tab="exhume" level={3} />
        <p className="exhume-lede">
          Exhume a published package in your browser. The page fetches the manifest from
          registry.npmjs.org, advisories from api.osv.dev and the main file from cdn.jsdelivr.net,
          then runs Necronomicon's AST hasher and purity detector locally. No login, no API key, no
          backend.
        </p>
        <form className="exhume-form" onSubmit={submit} data-testid="exhume-form">
          <input
            className="exhume-input mono"
            aria-label="npm package spec"
            data-testid="exhume-input"
            value={spec}
            onChange={(e) => setSpec(e.target.value)}
            placeholder="name@version"
            autoComplete="off"
            spellCheck={false}
          />
          <button className="btn exhume-run" disabled={busy} type="submit" data-testid="exhume-run">
            <Shovel className="exhume-run-icon" size={30} />
            <span>{busy ? "Exhuming…" : "Exhume"}</span>
          </button>
        </form>
        <div className="exhume-examples" role="group" aria-label="Example packages">
          {EXAMPLES.map((e) => (
            <button
              key={e}
              className="chip mono"
              onClick={() => {
                setSpec(e);
                void run(e);
              }}
            >
              {e}
            </button>
          ))}
        </div>
        {error ? (
          <p className="hard-gate" role="alert" data-testid="exhume-error">
            <strong>Incomplete:</strong> {error}. No partial result is shown.
          </p>
        ) : null}
      </GrimoirePanel>

      {result ? (
        <div className="grid-2 panel-gap reveal" data-testid="exhume-result">
          <GrimoirePanel title={`${result.pkg.name}@${result.pkg.version}`}>
            <p className="muted">
              published {result.pkg.publishedAt?.slice(0, 10) ?? "unknown"} · main file{" "}
              {result.pkg.mainFile} · {result.pkg.source.split("\n").length.toLocaleString("en-US")}{" "}
              lines · analysed in {result.elapsedMs.toFixed(0)} ms
            </p>
            <h3 className="panel-title">Advisories (OSV)</h3>
            {result.pkg.advisories.length === 0 ? (
              <p className="muted">None recorded for this version.</p>
            ) : (
              <ul className="plain">
                {result.pkg.advisories.map((a) => (
                  <li key={a.id}>
                    <span className="label label-crimson">{a.id}</span> {a.aliases.join(", ")} ·{" "}
                    {a.summary}
                  </li>
                ))}
              </ul>
            )}
            <h3 className="panel-title" style={{ marginTop: 12 }}>
              Purity (main file)
            </h3>
            {result.impurity.length === 0 ? (
              <p>
                <span className="label label-emerald" data-testid="purity">
                  PURE
                </span>{" "}
                no I/O, clock, randomness, process access or module-state writes found. A candidate
                for resurrection.
              </p>
            ) : (
              <>
                <p>
                  <span className="label label-amber" data-testid="purity">
                    IMPURE
                  </span>{" "}
                  Necronomicon would refuse to certify this without an adapter.
                </p>
                <ul className="plain mono">
                  {result.impurity.slice(0, 20).map((f, i) => (
                    <li key={i}>
                      L{f.line} {f.rule}: {f.detail}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </GrimoirePanel>
          <GrimoirePanel title={`Symbol map (${result.symbols.length} symbols)`}>
            <table className="matrix" style={{ minWidth: 0 }}>
              <thead>
                <tr>
                  <th>symbol</th>
                  <th>kind</th>
                  <th>lines</th>
                  <th>AST SHA-256</th>
                </tr>
              </thead>
              <tbody>
                {result.symbols.slice(0, 200).map((s) => (
                  <tr key={`${s.name}:${s.startLine}`}>
                    <td className="mono" style={{ textAlign: "left" }}>
                      {s.name}
                    </td>
                    <td>{s.kind}</td>
                    <td>
                      {s.startLine}-{s.endLine}
                    </td>
                    <td className="hash">{s.hash.slice(0, 16)}…</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </GrimoirePanel>
        </div>
      ) : null}
    </>
  );
}
