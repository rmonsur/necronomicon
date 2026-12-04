import type { ReactNode } from "react";

interface Props {
  title?: string;
  /** Decorative icon before the title; the title text carries the meaning. */
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  testId?: string;
}

export function GrimoirePanel({ title, icon, children, className, testId }: Props) {
  return (
    <section
      className={`grimoire-panel${className ? ` ${className}` : ""}`}
      {...(testId ? { "data-testid": testId } : {})}
    >
      {title ? (
        <h2 className="panel-title">
          {icon ? <span className="heading-icon">{icon}</span> : null}
          {title}
        </h2>
      ) : null}
      {children}
    </section>
  );
}
