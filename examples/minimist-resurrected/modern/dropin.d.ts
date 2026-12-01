// Types of the drop-in package, emitted from the rewrite's own interfaces.
import type { Options, ParsedArgs } from "./impl";

declare function minimist(args: string[], opts?: Options): ParsedArgs;
export = minimist;
