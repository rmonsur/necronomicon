export interface Context {
  root: string;
  json: boolean;
  out: (line: string) => void;
  err: (line: string) => void;
  /** Date string stamped into receipts. Supplied here because core never reads the clock. */
  today: () => string;
  readStdin: () => Promise<string>;
}

/** Print a result: a single JSON document with --json, otherwise human text. */
export function emit(ctx: Context, human: string, data: unknown): void {
  ctx.out(ctx.json ? JSON.stringify(data) : human);
}
