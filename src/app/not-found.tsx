import { DemoBar } from "@/components/web/demo-bar";
import { NotFoundView } from "@/components/web/not-found-view";
import { SiteFooter } from "@/components/web/site-footer";
import { SiteHeader } from "@/components/web/site-header";
import { isDemo } from "@/lib/env";

/** Globální 404 (adresy mimo veřejný web) se stejnou hlavičkou a patičkou. */
export default function GlobalNotFound() {
  return (
    <>
      {isDemo() ? <DemoBar /> : null}
      <SiteHeader />
      <main id="obsah">
        <NotFoundView />
      </main>
      <SiteFooter />
    </>
  );
}
