interface Props {
  source: string;
  /** 1-based line ranges to highlight as anchored. */
  anchored?: readonly (readonly [number, number])[];
  testId?: string;
}

/** Read-only numbered listing. Each line has id `code-line-<n>` so SoulThread can target it. */
export function CodeView({ source, anchored = [], testId }: Props) {
  const lines = source.split("\n");
  const isAnchored = (n: number): boolean => anchored.some(([a, b]) => n >= a && n <= b);
  return (
    <div className="codeview mono" {...(testId ? { "data-testid": testId } : {})}>
      {lines.map((text, i) => (
        <div
          key={i}
          id={`code-line-${i + 1}`}
          className={`codeline${isAnchored(i + 1) ? " anchored" : ""}`}
        >
          <span className="ln">{i + 1}</span>
          <span>{text}</span>
        </div>
      ))}
    </div>
  );
}
