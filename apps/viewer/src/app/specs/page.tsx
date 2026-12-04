"use client";

import { extractSymbols, type NecroMap } from "@necro/core";
import { useEffect, useMemo, useState } from "react";
import { useTarget } from "../../components/AppShell";
import { CodeView } from "../../components/CodeView";
import { GrimoirePanel } from "../../components/GrimoirePanel";
import { TabIntro } from "../../components/TabIntro";
import { SoulThread } from "../../components/SoulThread";
import { MAP_DATA, TARGET_DATA } from "../../generated/data";

type Req = NecroMap["requirements"][number];

function badge(req: Req): { text: string; cls: string } {
  if (req.status === "superseded") return { text: "SUPERSEDED", cls: "label-muted" };
  return req.locked
    ? { text: "LOCKED", cls: "label-crimson" }
    : { text: "FLEXIBLE", cls: "label-amber" };
}

export default function SpecsPage() {
  const { target } = useTarget();
  const data = TARGET_DATA[target];
  const requirements = useMemo(
    () => MAP_DATA.requirements.filter((r) => r.anchors.some((a) => a.file === data.modernPath)),
    [data.modernPath],
  );
  const [selectedId, setSelectedId] = useState<string | undefined>(requirements[0]?.id);
  const symbols = useMemo(() => extractSymbols(data.modernPath, data.modernSource), [data]);

  useEffect(() => setSelectedId(requirements[0]?.id), [requirements]);

  const selected = requirements.find((r) => r.id === selectedId);
  const scar = MAP_DATA.scars.find((s) => s.id === selected?.scarId);
  const anchoredSymbols = (selected?.anchors ?? []).map((a) => ({
    anchor: a,
    live: symbols.find((s) => s.name === a.symbol),
  }));
  const ranges = anchoredSymbols.flatMap((x) =>
    x.live ? [[x.live.startLine, x.live.endLine] as const] : [],
  );
  const firstLine = anchoredSymbols.find((x) => x.live)?.live?.startLine;

  useEffect(() => {
    if (firstLine)
      document.getElementById(`code-line-${firstLine}`)?.scrollIntoView({ block: "center" });
  }, [selectedId, firstLine]);

  return (
    <>
      <TabIntro tab="specs" />
      <div className="grid-2">
        <GrimoirePanel title="Exhumed EARS specs (.kiro/necronomicon/map.json)">
          {requirements.map((req) => {
            const b = badge(req);
            return (
              <button
                key={req.id}
                id={`spec-${req.id}`}
                data-testid={`spec-${req.id}`}
                className={`spec-card${req.status === "superseded" ? " superseded" : ""}`}
                aria-pressed={req.id === selectedId}
                onClick={() => setSelectedId(req.id)}
              >
                <div className="row">
                  <strong className="mono">{req.id}</strong>
                  <span className={`label ${b.cls}`}>{b.text}</span>
                  {req.scarId ? <span className="label label-crimson">{req.scarId}</span> : null}
                </div>
                <div>{req.text}</div>
              </button>
            );
          })}

          {selected && scar ? (
            <div className="json crimson" data-testid="scar-card">
              <strong>Scar provenance: {scar.id}</strong> ({scar.kind})<div>{scar.title}</div>
              <div className="muted">source: {scar.source}</div>
              <div className="muted">regression vector:</div>
              <pre className="mono" style={{ margin: 0 }}>
                {JSON.stringify(scar.regressionVector)}
              </pre>
            </div>
          ) : null}
        </GrimoirePanel>

        <GrimoirePanel title={`modern/src/${data.modernFile}`}>
          <div data-testid="symbol-inspector">
            {anchoredSymbols.map(({ anchor, live }) => {
              const bound = live?.hash === anchor.hash;
              return (
                <div key={anchor.symbol} className="row">
                  <strong className="mono">{anchor.symbol}</strong>
                  <span className={`label ${bound ? "label-emerald" : "label-crimson"}`}>
                    {bound ? "BOUND" : "DRIFT"}
                  </span>
                  <span className="hash" data-testid={`hash-${anchor.symbol}`}>
                    sha256 {live ? live.hash.slice(0, 16) : "missing"}…
                  </span>
                </div>
              );
            })}
          </div>
          <CodeView source={data.modernSource} anchored={ranges} testId="code-pane" />
          {selected?.locked && firstLine ? (
            <SoulThread fromId={`spec-${selected.id}`} toLine={firstLine} />
          ) : null}
        </GrimoirePanel>
      </div>
    </>
  );
}
