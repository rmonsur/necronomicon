import type { ReactNode } from "react";
import { TAB_INTROS, type TabKey } from "../content/tab-intros";
import { Cauldron, Coffin, Gavel, Ghost, Skull, SpiderWeb } from "./icons";

/** Each feature page's name and its decorative icon, shown in the tarot-framed header card. */
const TITLES: Readonly<Record<Exclude<TabKey, "exhume">, { title: string; icon: ReactNode }>> = {
  stuck: { title: "The Stuck List", icon: <Coffin size={34} /> },
  tribunal: { title: "The Tribunal", icon: <Gavel size={34} /> },
  replay: { title: "Exploit Replay", icon: <Skull size={34} /> },
  prover: { title: "Clean-Room Prover", icon: <Cauldron size={34} /> },
  specs: { title: "Specs & Code Anchors", icon: <SpiderWeb size={34} /> },
  drift: { title: "Live Drift Gate", icon: <Ghost size={34} /> },
};

function Body({ body }: { body: string }) {
  return (
    <>
      {body.split(/\n\s*\n/).map((para, i) => (
        <p key={i} className="tab-intro-body">
          {para}
        </p>
      ))}
    </>
  );
}

/**
 * The plain-language opener of a tab. Feature pages get a tarot-framed header card: page name
 * with its icon, the intro headline as subheading, then the intro body. Exhume shows the body
 * only, under its own hero heading. Renders nothing until the intro has a body.
 */
export function TabIntro({ tab }: { tab: TabKey }) {
  const intro = TAB_INTROS[tab];
  if (intro.body.trim() === "") return null;
  if (tab === "exhume") {
    return (
      <div className="tab-intro" data-testid="tab-intro-exhume">
        <Body body={intro.body} />
      </div>
    );
  }
  const { title, icon } = TITLES[tab];
  return (
    <header className="tab-intro tarot-frame" data-testid={`tab-intro-${tab}`}>
      <h2 className="tab-intro-title">
        <span className="heading-icon">{icon}</span>
        {title}
      </h2>
      <p className="tab-intro-headline">{intro.headline}</p>
      <Body body={intro.body} />
    </header>
  );
}
