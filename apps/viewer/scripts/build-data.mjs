// Generates src/generated/* from the repo so the viewer never hand-writes numbers or sources.
// Runs before dev, build and typecheck. Pure file reads and writes: no network.
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = join(APP, "../..");
const OUT = join(APP, "src/generated");

const TARGETS = [
  {
    key: "optimist",
    example: "optimist-resurrected",
    label: "node-optimist",
    badge: "CVE-2020-7598",
    legacyFile: "optimist.js",
    modernFile: "optimist.ts",
    legacyYear: "2014",
  },
  {
    key: "jsonselect",
    example: "jsonselect-resurrected",
    label: "JSONSelect",
    badge: "2012 ES3",
    legacyFile: "jsonselect.js",
    modernFile: "jsonselect.ts",
    legacyYear: "2012",
  },
];

const read = (path) => readFileSync(join(REPO, path), "utf8");
const readIf = (path) => (existsSync(join(REPO, path)) ? read(path) : null);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, "harness"), { recursive: true });

// Copy only the harnesses the in-browser prover imports. The others (for example the round 3
// harnesses written headless by necro-adversary) are not type-checked under the viewer's
// tsconfig, and copying them would make the viewer build depend on code it never runs.
const conformance = join(REPO, ".kiro/necronomicon/conformance");
for (const t of TARGETS) {
  const file = `${t.key}.differential.ts`;
  cpSync(join(conformance, file), join(OUT, "harness", file));
}

const targets = {};
for (const t of TARGETS) {
  const dir = `examples/${t.example}`;
  const config = JSON.parse(read(`${dir}/necro.config.json`));
  targets[t.key] = {
    ...t,
    modernPath: `${dir}/modern/src/${t.modernFile}`,
    legacyPath: `${dir}/legacy/src/${t.legacyFile}`,
    legacySource: read(`${dir}/legacy/src/${t.legacyFile}`),
    modernSource: read(`${dir}/modern/src/${t.modernFile}`),
    draft1Source: read(`${dir}/drafts/draft1-naive.ts`),
    receipt: readIf(`${dir}/CONTRACT_DIFF.md`),
    seed: config.seed,
  };
}

const map = JSON.parse(read(".kiro/necronomicon/map.json"));

// Exploit Replay: the published PoCs come verbatim from tribunal/targets.json (W5), the legacy
// source from examples/*/legacy/src and the rewrite from the built drop-in package.
const dropins = spawnSync(process.execPath, [join(REPO, "scripts/build-dropins.mjs")], {
  encoding: "utf8",
});
if (dropins.status !== 0) throw new Error(`build-dropins failed: ${dropins.stderr}`);
/**
 * Sibling files of a legacy entry ("./parse.js") and its runtime dependencies ("boolbase"),
 * so the replay worker can load packages that span several files.
 */
function dependencyModules(dir) {
  const modules = {};
  const upstream = JSON.parse(read(`${dir}/legacy/package.upstream.json`));
  for (const dep of Object.keys(upstream.dependencies ?? {})) {
    const pkg = JSON.parse(read(`node_modules/${dep}/package.json`));
    modules[dep] = read(`node_modules/${dep}/${pkg.main ?? "index.js"}`);
  }
  return modules;
}

function legacyModules(dir, entry) {
  const srcDir = join(dir, entry, "..");
  const modules = dependencyModules(dir);
  for (const f of readdirSync(join(REPO, srcDir)).filter((n) => n.endsWith(".js"))) {
    modules[`./${f}`] = read(`${srcDir}/${f}`);
  }
  return modules;
}

const tribunalTargets = JSON.parse(read("tribunal/targets.json")).targets;
const replay = [];
for (const t of tribunalTargets) {
  const poc = t.w5?.pocs?.[0];
  if (!poc || !t.example) continue;
  const dir = `examples/${t.example}`;
  // A blind target has a PoC from its judge commit on, but no rewrite until it is raised.
  if (!existsSync(join(REPO, dir, "modern", "dropin.cjs"))) continue;
  const config = JSON.parse(read(`${dir}/necro.config.json`));
  replay.push({
    id: t.id,
    package: `${t.legacy.name}@${t.legacy.version}`,
    advisory: poc.advisory,
    source: poc.source,
    kind: poc.kind,
    binding: poc.binding,
    code: poc.code,
    pollutionCheck: poc.pollutionCheck ?? "false",
    legacySource: read(`${dir}/${config.legacy.source}`),
    legacyModules: legacyModules(dir, config.legacy.source),
    // The rewrite gets the legacy package's runtime dependencies only, never its files.
    rewriteModules: dependencyModules(dir),
    rewriteIndex: read(`${dir}/dropin/index.js`),
    rewriteImpl: read(`${dir}/dropin/impl.cjs`),
  });
}

// Tribunal rounds: pre-registrations from main, results from the tribunal-log branch
// (extracted into tribunal/rounds by CI or `git archive origin/tribunal-log rounds`).
// Rekor indices are read from the committed cosign bundles, never typed in.
function rekorEntry(bundle) {
  const legacy = bundle?.rekorBundle?.Payload ?? bundle?.rekorBundle?.payload;
  if (legacy?.logIndex !== undefined)
    return { logIndex: Number(legacy.logIndex), integratedTime: Number(legacy.integratedTime) };
  const entry = bundle?.verificationMaterial?.tlogEntries?.[0];
  if (entry?.logIndex !== undefined)
    return { logIndex: Number(entry.logIndex), integratedTime: Number(entry.integratedTime) };
  return { logIndex: null, integratedTime: null };
}

const roundsDir = join(REPO, "tribunal/rounds");
const rounds = [];
if (existsSync(roundsDir)) {
  for (const name of readdirSync(roundsDir)
    .filter((n) => /^round-\d+$/.test(n))
    .sort((a, b) => Number(a.slice(6)) - Number(b.slice(6)))) {
    const dir = `tribunal/rounds/${name}`;
    const pre = JSON.parse(read(`${dir}/preregister.json`));
    const matrixText = readIf(`${dir}/matrix.json`);
    const matrix = matrixText ? JSON.parse(matrixText) : null;
    let notary = null;
    const runId = matrix?.notary?.runUrl?.split("/").pop();
    if (runId && existsSync(join(REPO, dir, "runs", runId))) {
      const bundle = (f) => {
        const t = readIf(`${dir}/runs/${runId}/${f}`);
        return t ? rekorEntry(JSON.parse(t)) : { logIndex: null, integratedTime: null };
      };
      notary = {
        runUrl: matrix.notary.runUrl,
        preregister: bundle("preregister.sigstore.json"),
        matrix: bundle("matrix.sigstore.json"),
      };
    }
    const { frozen: _frozen, ...preNoHashes } = pre;
    rounds.push({ round: pre.round, preregister: preNoHashes, matrix, notary });
  }
}

const banner = "// GENERATED by scripts/build-data.mjs. Do not edit.\n";
writeFileSync(
  join(OUT, "data.ts"),
  `${banner}import type { NecroMap } from "@necro/core";\nimport type { TribunalRound } from "../tribunal/types";\n\nexport const TARGET_DATA = ${JSON.stringify(targets, null, 2)} as const;\n\nexport const MAP_DATA = ${JSON.stringify(map, null, 2)} as unknown as NecroMap;\n\nexport const TRIBUNAL_ROUNDS = ${JSON.stringify(rounds)} as unknown as TribunalRound[];\n\nexport const REPLAY_DATA = ${JSON.stringify(replay)};\n`,
);
console.log(
  `viewer data: ${Object.keys(targets).length} targets, ${map.requirements.length} requirements`,
);
