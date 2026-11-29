import type { ReactNode } from "react";

interface Props {
  title?: string;
  children: ReactNode;
  className?: string;
  testId?: string;
}

export function GrimoirePanel({ title, children, className, testId }: Props) {
  return (
    <section
      className={`grimoire-panel${className ? ` ${className}` : ""}`}
      {...(testId ? { "data-testid": testId } : {})}
    >
      {title ? <h2 className="panel-title">{title}</h2> : null}
      {children}
    </section>
  );
}
