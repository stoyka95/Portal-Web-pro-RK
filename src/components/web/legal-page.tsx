import type { ReactNode } from "react";
import { Card, Container } from "./container";
import { PageHero } from "./page-hero";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <>
      <PageHero crumbs={[{ name: "Úvod", href: "/" }, { name: title }]} eyebrow="Právní informace" title={title} intro={`Platné od ${updated}.`} />
      <Container className="mt-4 sm:mt-6">
        <Card className="mx-auto max-w-3xl p-6 sm:p-10">
          <p className="mb-8 rounded-2xl bg-accent/10 p-4 text-sm text-accent-strong">
            Ukázkový text pro demo. Před ostrým provozem ho musí zkontrolovat a doplnit advokát.
          </p>
          <div className="space-y-5 leading-relaxed [&_h2]:pt-4 [&_h2]:text-2xl [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6">{children}</div>
        </Card>
      </Container>
    </>
  );
}
