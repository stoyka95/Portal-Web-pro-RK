import { DemoBar } from "@/components/web/demo-bar";
import { SiteFooter } from "@/components/web/site-footer";
import { SiteHeader } from "@/components/web/site-header";
import { isDemo } from "@/lib/env";
import { RevealObserver } from "@/components/motion/reveal-observer";

export default function WebLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#obsah" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2">
        Přeskočit na obsah
      </a>
      {isDemo() ? <DemoBar /> : null}
      <SiteHeader />
      <main id="obsah">{children}</main>
      <SiteFooter />
      <RevealObserver />
    </>
  );
}
