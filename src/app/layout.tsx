import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import { isDemo, siteUrl } from "@/lib/env";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin", "latin-ext"], variable: "--font-fraunces", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Dvorek & Klíč Reality", template: "%s | Dvorek & Klíč Reality" },
  description: "Prodej a pronájem bytů, domů a pozemků. Ověřené nabídky, osobní makléř a jasný postup od prvního telefonu po předání klíčů.",
  robots: isDemo() ? { index: false, follow: false } : { index: true, follow: true },
  openGraph: { locale: "cs_CZ", type: "website", siteName: "Dvorek & Klíč Reality" },
};

export const viewport: Viewport = { themeColor: "#1F4D3A" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="cs" className={`${inter.variable} ${fraunces.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
