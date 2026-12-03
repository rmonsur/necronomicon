// Builds each rewrite as a drop-in npm package that looks exactly like the legacy package
// (same name, version and entry shape), so external test suites can load it unchanged.
//
//   examples/<cap>/modern/src/*.ts   -> examples/<cap>/dropin/impl.cjs (+ impl.d.ts)
//   examples/<cap>/modern/dropin.cjs -> examples/<cap>/dropin/index.js
//   examples/<cap>/modern/dropin.d.ts (optional) -> examples/<cap>/dropin/index.d.ts
//
// Usage: node scripts/build-dropins.mjs [cap...]   (default: every example with modern/dropin.cjs)
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = process.env.TRIBUNAL_ROOT ?? join(dirname(fileURLToPath(import.meta.url)), "..");

function build(cap) {
  const dir = join(ROOT, "examples", cap);
  const modern = join(dir, "modern");
  const sources = readdirSync(join(modern, "src")).filter((f) => f.endsWith(".ts"));
  if (sources.length !== 1)
    throw new Error(`${cap}: expected exactly one modern/src/*.ts, found ${sources.length}`);
  const srcFile = join(modern, "src", sources[0]);
  const upstream = JSON.parse(readFileSync(join(dir, "legacy", "package.upstream.json"), "utf8"));
  const out = join(dir, "dropin");
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  const text = readFileSync(srcFile, "utf8");
  const js = ts.transpileModule(text, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    fileName: srcFile,
  });
  writeFileSync(join(out, "impl.cjs"), js.outputText);

  const host = ts.createCompilerHost({});
  const program = ts.createProgram(
    [srcFile],
    {
      declaration: true,
      emitDeclarationOnly: true,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      lib: ["lib.es2022.d.ts", "lib.dom.d.ts"],
      skipLibCheck: true,
      strict: true,
    },
    host,
  );
  let dts = "";
  program.emit(
    undefined,
    (_name, data) => {
      dts = data;
    },
    undefined,
    true,
  );
  writeFileSync(join(out, "impl.d.ts"), dts);

  copyFileSync(join(modern, "dropin.cjs"), join(out, "index.js"));
  if (existsSync(join(modern, "dropin.d.ts")))
    copyFileSync(join(modern, "dropin.d.ts"), join(out, "index.d.ts"));
  writeFileSync(
    join(out, "package.json"),
    `${JSON.stringify(
      {
        name: upstream.name,
        version: upstream.version,
        description: `Necronomicon clean-room rewrite of ${upstream.name}@${upstream.version}`,
        main: "index.js",
        // The legacy package's runtime dependencies, so npm dedupes them with the dependent's
        // copies (css-select compares boolbase functions by identity).
        ...(upstream.dependencies ? { dependencies: upstream.dependencies } : {}),
        ...(existsSync(join(modern, "dropin.d.ts")) ? { types: "index.d.ts" } : {}),
        license: "MIT",
      },
      null,
      2,
    )}\n`,
  );
  console.log(
    `dropin ${cap}: ${upstream.name}@${upstream.version} -> ${join("examples", cap, "dropin")}`,
  );
}

const caps = process.argv.slice(2);
const all = readdirSync(join(ROOT, "examples")).filter((c) =>
  existsSync(join(ROOT, "examples", c, "modern", "dropin.cjs")),
);
for (const cap of caps.length ? caps : all) build(cap);
