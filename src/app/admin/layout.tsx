import type { Metadata } from "next";
import { DemoBar } from "@/components/web/demo-bar";
import { isDemo } from "@/lib/env";

export const metadata: Metadata = {
  title: { default: "Administrace", template: "%s | Administrace D&K" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg">
      {isDemo() ? <DemoBar /> : null}
      {children}
    </div>
  );
}
