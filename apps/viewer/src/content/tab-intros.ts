/**
 * STUB. The owner replaces this file with the writer's copy. An empty body hides the intro,
 * so the site never shows this placeholder.
 */
export type TabKey = "exhume" | "stuck" | "tribunal" | "replay" | "prover" | "specs" | "drift";
export type TabIntro = { headline: string; body: string };

export const TAB_INTROS: Readonly<Record<TabKey, TabIntro>> = {
  exhume: { headline: "Intro pending", body: "" },
  stuck: { headline: "Intro pending", body: "" },
  tribunal: { headline: "Intro pending", body: "" },
  replay: { headline: "Intro pending", body: "" },
  prover: { headline: "Intro pending", body: "" },
  specs: { headline: "Intro pending", body: "" },
  drift: { headline: "Intro pending", body: "" },
};
