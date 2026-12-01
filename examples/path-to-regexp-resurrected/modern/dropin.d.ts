// Types of the drop-in package, from the rewrite's own interfaces.
import type { Key, Options, Path } from "./impl";

declare function pathToRegexp(path: Path, keys?: Key[], options?: Options): RegExp;
export = pathToRegexp;
