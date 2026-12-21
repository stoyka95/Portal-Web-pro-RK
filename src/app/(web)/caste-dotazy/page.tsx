import type { Metadata } from "next";
import { Card, Container } from "@/components/web/container";
import { JsonLd } from "@/components/web/json-ld";
import { PageHero } from "@/components/web/page-hero";
import { ButtonLink } from "@/components/web/button";
import { getFaqs } from "@/server/public/content";

export const metadata: Metadata = {
  title: "Časté dotazy",
  description: "Odpovědi na nejčastější otázky k prodeji, koupi a pronájmu nemovitosti s naší kanceláří.",
  alternates: { canonical: "/caste-dotazy" },
};

export default async function Page() {
  const faqs = await getFaqs();
  return (
    <>
      <PageHero crumbs={[{ name: "Úvod", href: "/" }, { name: "Časté dotazy" }]} eyebrow="Časté dotazy" title="Na co se nás ptáte" />
      <Container className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 lg:grid-cols-12">
        <div className="grid gap-3 lg:col-span-8">
          {faqs.map((f, i) => (
            <details key={f.question} className="group card p-5 open:shadow-card-hover sm:p-6" open={i === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-serif text-lg [&::-webkit-details-marker]:hidden">
                {f.question}
                <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-muted font-sans transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 text-muted">{f.answer}</p>
            </details>
          ))}
        </div>
        <Card tone="dark" className="self-start p-6 sm:p-8 lg:col-span-4">
          <h2 className="text-2xl">Nenašli jste odpověď?</h2>
          <p className="mt-2 text-sm opacity-85">Napište nám, odpovíme nejpozději další pracovní den.</p>
          <ButtonLink href="/kontakt" variant="accent" className="mt-6">
            Napsat dotaz
          </ButtonLink>
        </Card>
      </Container>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
        }}
      />
    </>
  );
}
