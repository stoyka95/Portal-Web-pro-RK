import type { Metadata } from "next";
import { Suspense } from "react";
import { ButtonLink } from "@/components/web/button";
import { Card, Container } from "@/components/web/container";
import { getDb } from "@/server/db/client";
import { confirmSavedSearch } from "@/server/watchdog/service";

export const metadata: Metadata = { title: "Potvrzení hlídacího psa", robots: { index: false, follow: false } };

type SP = Promise<Record<string, string | string[] | undefined>>;

async function Confirm({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const t = typeof sp.t === "string" ? sp.t : null;
  const res = await confirmSavedSearch(await getDb(), t);
  return res === "ok" ? (
    <>
      <h1 className="text-3xl sm:text-4xl">Hlídací pes je aktivní</h1>
      <p className="mt-3 text-muted">Díky za potvrzení. Nové nabídky vám budeme posílat e-mailem.</p>
      <ButtonLink href="/prodej" className="mt-6">
        Prohlédnout nabídky
      </ButtonLink>
    </>
  ) : (
    <>
      <h1 className="text-3xl sm:text-4xl">Odkaz nefunguje</h1>
      <p className="mt-3 text-muted">Odkaz je neplatný nebo poškozený. Nastavte prosím hlídání znovu.</p>
      <ButtonLink href="/hlidaci-pes" className="mt-6">
        Nastavit hlídacího psa
      </ButtonLink>
    </>
  );
}

export default function Page({ searchParams }: { searchParams: SP }) {
  return (
    <Container className="pt-6">
      <Card className="mx-auto max-w-2xl p-8 text-center sm:p-12">
        <Suspense fallback={<p className="text-muted">Ověřuji odkaz…</p>}>
          <Confirm searchParams={searchParams} />
        </Suspense>
      </Card>
    </Container>
  );
}
