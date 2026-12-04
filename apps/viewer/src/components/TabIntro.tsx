import { TAB_INTROS, type TabKey } from "../content/tab-intros";

interface Props {
  tab: TabKey;
  /** 2 when the intro opens the page; 3 when it sits under the page's own heading (Exhume). */
  level?: 2 | 3;
}

/** The plain-language opener above a tab's own description. Renders nothing until it has a body. */
export function TabIntro({ tab, level = 2 }: Props) {
  const intro = TAB_INTROS[tab];
  if (intro.body.trim() === "") return null;
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <div className="tab-intro" data-testid={`tab-intro-${tab}`}>
      <Heading className="tab-intro-headline">{intro.headline}</Heading>
      {intro.body.split(/\n\s*\n/).map((para, i) => (
        <p key={i} className="tab-intro-body">
          {para}
        </p>
      ))}
    </div>
  );
}
