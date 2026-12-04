import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/butcherman/latin-400.css";
import "@fontsource/cinzel/600.css";
import "@fontsource/creepster/latin-400.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "@fontsource/jetbrains-mono/400.css";
import "../styles/globals.css";
import { AppShell } from "../components/AppShell";

export const metadata: Metadata = {
  title: "Necronomicon: The Tribunal",
  description:
    "Abandoned npm packages with a known CVE, rewritten in TypeScript and judged by seven witnesses we did not write. Every verdict is predicted and logged in Sigstore Rekor first. Built with Kiro.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
