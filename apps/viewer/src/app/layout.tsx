import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/cinzel/600.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "@fontsource/jetbrains-mono/400.css";
import "../styles/globals.css";
import { AppShell } from "../components/AppShell";

export const metadata: Metadata = {
  title: "Necronomicon: clean-room compiler for legacy code",
  description:
    "Delete the legacy source, keep the behaviour. A deterministic, in-browser differential prover built with Kiro.",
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
