import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { buttonClass } from "@/components/web/button";
import { Card, Container } from "@/components/web/container";
import { getDb } from "@/server/db/client";
import { unsubscribeSavedSearch } from "@/server/watchdog/service";
import { verifyToken } from "@/server/watchdog/token";

export const metadata: Metadata = { title: "Odhlášení hlídacího psa", robots: { index: false, follow: false } };

type SP = Promise<Record<string, string | string[] | undefined>>;

async function unsubscribe(fd: FormData) {
  "use server";
  const t = fd.get("t");
  await unsubscribeSavedSearch(await getDb(), typeof t === "string" ? t : null);
  redirect("/hlidaci-pes/odhlasit?hotovo=1");
}

async function Body({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  if (sp.hotovo) {
    return (
      <>
        <h1 className="text-3xl sm:text-4xl">Odhlášeno</h1>
        <p className="mt-3 text-muted">Žádné další e-maily z tohoto hledání vám nepošleme.</p>
      </>
    );
  }
  const t = typeof sp.t === "string" ? sp.t : "";
  if (!verifyToken("unsubscribe", t)) {
    return (
      <>
        <h1 className="text-3xl sm:text-4xl">Odkaz nefunguje</h1>
        <p className="mt-3 text-muted">Odkaz je neplatný. Napište nám prosím a odhlásíme vás ručně.</p>
      </>
    );
  }
  // Tlačítko (POST) místo odhlášení přímo z odkazu: antivirové skenery e-mailů odkazy otevírají.
  return (
    <>
      <h1 className="text-3xl sm:text-4xl">Odhlásit hlídacího psa?</h1>
      <p className="mt-3 text-muted">Přestaneme vám posílat nabídky z tohoto hledání.</p>
      <form action={unsubscribe} className="mt-6">
        <input type="hidden" name="t" value={t} />
        <button type="submit" className={buttonClass("primary")}>
          Ano, odhlásit
        </button>
      </form>
    </>
  );
}

export default function Page({ searchParams }: { searchParams: SP }) {
  return (
    <Container className="pt-6">
      <Card className="mx-auto max-w-2xl p-8 text-center sm:p-12">
        <Suspense fallback={<p className="text-muted">Načítám…</p>}>
          <Body searchParams={searchParams} />
        </Suspense>
      </Card>
    </Container>
  );
}
