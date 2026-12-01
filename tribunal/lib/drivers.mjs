// W4 drivers call a package's documented public API with one corpus input and return what a
// caller can observe. They contain no assertions. Regions are the pre-registered superseded
// input classes, transcribed from the advisory texts.

export const DRIVERS = {
  /** path-to-regexp@0.1.x: compile a route with default options. */
  "path-to-regexp-compile": function drive(pkg, route) {
    const keys = [];
    const re = pkg(route, keys);
    return {
      source: re.source,
      flags: re.flags,
      keys: keys.map((k) => [k.name, k.optional, k.offset]),
    };
  },
  /** minimist: parse an argv array. */
  "minimist-parse": function drive(pkg, argv) {
    return pkg(argv);
  },
  /** ini: parse a file's text. */
  "ini-parse": function drive(pkg, text) {
    return pkg.parse(text);
  },
  /** ms: parse a duration literal (string) or format a number. */
  "ms-call": function drive(pkg, value) {
    const out = pkg(value);
    return out === undefined ? { undefined: true } : out;
  },
};

const FORBIDDEN = /(^|[.[\]])(__proto__|constructor|prototype)([.[\]]|$)/;

export const REGIONS = {
  /**
   * GHSA-9wv6-86v2-598j / GHSA-37ch-88jc-xwx2: two or more parameters in one segment,
   * separated by something that is not ".", without a custom pattern on the later one.
   */
  "path-to-regexp-multi-param-segment": (route) =>
    typeof route === "string" &&
    route.split("/").some((seg) => {
      const params = [...seg.matchAll(/:(\w+)(\([^)]*\))?(\*)?/g)];
      for (let i = 1; i < params.length; i++) {
        const prev = params[i - 1];
        const cur = params[i];
        const between = seg.slice(prev.index + prev[0].length, cur.index).replace(/^\?/, "");
        if (
          between !== "" &&
          !between.endsWith(".") &&
          cur[2] === undefined &&
          prev[3] === undefined
        )
          return true;
      }
      return false;
    }),
  /** GHSA-xvch-5gv4-984h: keys reaching __proto__ / constructor / prototype. */
  "minimist-proto-keys": (argv) =>
    Array.isArray(argv) &&
    argv.some((a) => typeof a === "string" && FORBIDDEN.test(a.replace(/^-+/, "").split("=")[0])),
  /** GHSA-qqgx-2p2h-9c37: sections or keys naming __proto__ / constructor / prototype. */
  "ini-proto-sections": (text) =>
    typeof text === "string" && /(^|\n)\s*\[?[^\n\]=]*(__proto__|constructor|prototype)/.test(text),
  /** GHSA-w9mr-4mfr-499f: long inputs that drive the duration regex into backtracking. */
  "ms-long-input": (value) => typeof value === "string" && value.length > 100,
};
