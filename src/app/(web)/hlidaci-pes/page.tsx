import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, Container, Eyebrow } from "@/components/web/container";
import { PageHero } from "@/components/web/page-hero";
import { WatchdogForm, type WatchdogDefaults } from "@/components/forms/watchdog-form";
import { publicCities } from "@/server/public/listings";

export const metadata: Metadata = {
  title: "Hlídací pes",
  description: "Nastavte si hlídání nových nabídek. Po potvrzení e-mailu vám pošleme nové nabídky dřív, než je uvidí ostatní.",
  alternates: { canonical: "/hlidaci-pes" },
};

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function FormLoader({ searchParams }: { searchParams: SP }) {
  const [sp, cities] = await Promise.all([searchParams, publicCities()]);
  const defaults: WatchdogDefaults = {
    nabidka: one(sp.nabidka),
    typ: one(sp.typ),
    mesto: one(sp.mesto),
    cena_do: one(sp.cena_do),
    dispozice: one(sp.dispozice),
  };
  const state = one(sp.stav);
  return (
    <>
      {state === "potvrzeno" ? (
        <p role="status" className="mb-6 rounded-2xl bg-sage px-4 py-3 text-sm">
          <strong>Potvrzeno.</strong> Hlídací pes je aktivní, nové nabídky vám budeme posílat e-mailem.
        </p>
      ) : null}
      <WatchdogForm cities={cities} defaults={defaults} />
    </>
  );
}

export default function Page({ searchParams }: { searchParams: SP }) {
  return (
    <>
      <PageHero
        crumbs={[{ name: "Úvod", href: "/" }, { name: "Hlídací pes" }]}
        eyebrow="Hlídací pes"
        title="Nové nabídky vám přijdou e-mailem"
        intro="Nastavte, co hledáte. Jakmile přidáme odpovídající nabídku, pošleme vám ji – denně, týdně nebo hned."
      />
      <Container className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 lg:grid-cols-12">
        <Card className="p-6 sm:p-10 lg:col-span-8">
          <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-surface-muted" />}>
            <FormLoader searchParams={searchParams} />
          </Suspense>
        </Card>
        <Card tone="sage" className="self-start p-6 sm:p-8 lg:col-span-4">
          <Eyebrow>Jak to funguje</Eyebrow>
          <ol className="mt-2 space-y-4 text-sm">
            <li>
              <strong className="block font-serif text-lg font-normal">1. Nastavíte hledání</strong>
              Typ, město, cenu a dispozici.
            </li>
            <li>
              <strong className="block font-serif text-lg font-normal">2. Potvrdíte e-mail</strong>
              Bez potvrzení vám nic neposíláme.
            </li>
            <li>
              <strong className="block font-serif text-lg font-normal">3. Dostáváte nabídky</strong>
              Odhlásíte se jedním klikem v každém e-mailu.
            </li>
          </ol>
        </Card>
      </Container>
    </>
  );
}
