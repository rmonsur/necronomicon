# Design: Viewer upgrade

- `NEXT_PUBLIC_BASE_PATH` sets `basePath` and `assetPrefix` (empty locally, `/necronomicon` on Pages). Worker and font URLs go through the bundler so they inherit the base path.
- Routes: `/tribunal` (new hero tab, first in the nav), `/` prover, `/specs`, `/drift`, `/exhume` (Try Any npm Package), `/replay` (Exploit Replay).
- Tribunal data: `scripts/build-data.mjs` reads `tribunal/rounds/*/{preregister,matrix}.json` from the working tree (CI checks out the `tribunal-log` branch into `tribunal/rounds` before the build).
- Try Any npm Package: `src/exhume/fetch.ts` is the only module allowed to call `fetch`. It resolves the version from the packument, the main file from `package.json` (`main` or `index.js`), the source from jsDelivr, advisories from OSV. Analysis runs in the existing worker pattern to keep the UI responsive.
- Exploit Replay: `src/sandbox/replay.ts` loads legacy and rewrite sources bundled at build time; each run gets a fresh worker; the legacy ReDoS run is capped by terminating the worker after 3 s and reported as "over 3,000 ms (terminated)".
