import type { Metadata, Viewport } from "next";
import { DM_Sans, Libre_Baskerville } from "next/font/google";
import { isDemo, siteUrl } from "@/lib/env";
import "./globals.css";

// Písma: nadpisy Libre Baskerville, text DM Sans (obě s plnou českou diakritikou).
const sans = DM_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-sans-family", display: "swap" });
const serif = Libre_Baskerville({ subsets: ["latin", "latin-ext"], weight: "variable", variable: "--font-serif-family", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Dvorek & Klíč Reality", template: "%s | Dvorek & Klíč Reality" },
  description: "Prodej a pronájem bytů, domů a pozemků. Ověřené nabídky, osobní makléř a jasný postup od prvního telefonu po předání klíčů.",
  robots: isDemo() ? { index: false, follow: false } : { index: true, follow: true },
  openGraph: { locale: "cs_CZ", type: "website", siteName: "Dvorek & Klíč Reality" },
};

export const viewport: Viewport = { themeColor: "#F4EFE7" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="cs" className={`${sans.variable} ${serif.variable}`} suppressHydrationWarning>
      <head>
        {/* Animace odhalení se zapínají jen s JavaScriptem; bez něj je obsah vidět hned. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
