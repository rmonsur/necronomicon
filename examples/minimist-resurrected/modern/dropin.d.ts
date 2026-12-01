// Types of the drop-in package. Shape follows the public minimist API that callers already
// type against: a callable with a merged namespace (Opts, ParsedArgs) and generic overloads.
// `any` is part of that public contract: parsed flag values are untyped strings, numbers or booleans.
/* eslint-disable @typescript-eslint/no-explicit-any */

declare function minimist(args?: string[], opts?: minimist.Opts): minimist.ParsedArgs;
declare function minimist<T>(args?: string[], opts?: minimist.Opts): T & minimist.ParsedArgs;
declare function minimist<T extends minimist.ParsedArgs>(args?: string[], opts?: minimist.Opts): T;

declare namespace minimist {
  interface Opts {
    string?: string | string[] | undefined;
    boolean?: boolean | string | string[] | undefined;
    alias?: { [key: string]: string | string[] } | undefined;
    default?: { [key: string]: any } | undefined;
    stopEarly?: boolean | undefined;
    unknown?: ((arg: string) => boolean) | undefined;
    "--"?: boolean | undefined;
  }

  interface ParsedArgs {
    [arg: string]: any;
    "--"?: string[] | undefined;
    _: string[];
  }
}

export = minimist;
