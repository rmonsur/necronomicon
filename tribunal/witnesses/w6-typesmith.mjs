// W6 The Typesmith: DefinitelyTyped's own test file for the legacy API, compiled with
// `tsc --noEmit` against the subject's type declarations. The control compile uses the
// DefinitelyTyped declarations themselves at the same commit.
// PASS when the DefinitelyTyped test file compiles with zero errors against the subject.
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { freshDir, sh, subjectPackageDir } from "../lib/common.mjs";
import { tools } from "../lib/suite.mjs";

async function raw(cfg, file) {
  const url = `https://raw.githubusercontent.com/DefinitelyTyped/DefinitelyTyped/${cfg.sha}/${cfg.dir}/${file}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.text();
}

function compile(cfg, testText, typesDir, label) {
  const dir = freshDir("w6", label);
  const pkgDir = join(dir, "node_modules", cfg.module);
  mkdirSync(pkgDir, { recursive: true });
  cpSync(typesDir, pkgDir, { recursive: true });
  writeFileSync(join(dir, "test.ts"), testText);
  writeFileSync(
    join(dir, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        module: "commonjs",
        // Since round 5 a target may set the lib list of its DefinitelyTyped tsconfig.json.
        lib: cfg.lib ?? ["es6"],
        strict: true,
        noImplicitAny: true,
        noImplicitThis: true,
        strictNullChecks: true,
        strictFunctionTypes: true,
        types: [],
        noEmit: true,
        forceConsistentCasingInFileNames: true,
        esModuleInterop: false,
      },
      files: ["test.ts"],
    }),
  );
  const tsc = join(tools([`typescript@${cfg.typescript}`]), "node_modules/.bin/tsc");
  const r = sh(tsc, ["-p", "tsconfig.json"], { cwd: dir, timeoutMs: 300_000 });
  const errors = (r.stdout.match(/error TS\d+/g) ?? []).length;
  return { errors, output: r.stdout.split("\n").filter(Boolean).slice(0, 20) };
}

export async function w6(target, subject) {
  const cfg = target.w6;
  if (!cfg)
    return {
      observed: "N/A",
      detail: { reason: target.na?.W6 ?? "no DefinitelyTyped types for this version" },
    };
  const testText = await raw(cfg, cfg.testFile);
  const dtTypes = freshDir("w6", `${target.id}-dt-types`);
  writeFileSync(join(dtTypes, "index.d.ts"), await raw(cfg, "index.d.ts"));
  writeFileSync(
    join(dtTypes, "package.json"),
    JSON.stringify({ name: cfg.module, types: "index.d.ts" }),
  );
  const control = compile(cfg, testText, dtTypes, `${target.id}-control`);
  const other = compile(
    cfg,
    testText,
    subjectPackageDir(target, subject),
    `${target.id}-${subject}`,
  );
  return {
    observed: other.errors === 0 && control.errors === 0 ? "PASS" : "RED",
    detail: {
      definitelyTyped: `${cfg.dir}@${cfg.sha.slice(0, 12)}`,
      testFile: cfg.testFile,
      dtDeclarations: control,
      [subject]: other,
    },
  };
}
