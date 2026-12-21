import type { Metadata } from "next";
import { Reveal } from "@/components/motion/reveal";
import { Card, Container, Eyebrow, SectionHeading } from "@/components/web/container";
import { PageHero } from "@/components/web/page-hero";
import { ValuationForm } from "@/components/forms/valuation-form";
import { JsonLd } from "@/components/web/json-ld";
import { getFaqs } from "@/server/public/content";

export const metadata: Metadata = {
  title: "Prodej nemovitosti s makléřem",
  description: "Odhad ceny do dvou pracovních dnů, výhradní smlouva nejvýš na šest měsíců a jasná provize. Postup prodeje krok za krokem.",
  alternates: { canonical: "/prodat-nemovitost" },
};

const STEPS = [
  { t: "Odhad ceny", b: "Prohlédneme nemovitost a do dvou pracovních dnů pošleme odhad podložený skutečnými prodeji v okolí." },
  { t: "Smlouva a podklady", b: "Zprostředkovatelská smlouva na nejvýš šest měsíců. Zajistíme výpis z katastru, PENB a půdorys." },
  { t: "Fotky a inzerce", b: "Profesionální fotky, popis a zveřejnění na hlavních portálech. Uvidíte, kde inzerát běží." },
  { t: "Prohlídky", b: "Prohlídky vedeme my. Každý týden dostanete přehled zájmu a zpětnou vazbu zájemců." },
  { t: "Rezervace a kupní smlouva", b: "Smlouvy připraví spolupracující advokát, kupní cena jde do úschovy." },
  { t: "Katastr a předání", b: "Pohlídáme vklad do katastru, předávací protokol i přepis energií." },
];

const PROMISES = [
  { n: "6", l: "měsíců nejdéle trvá výhradní smlouva" },
  { n: "2", l: "pracovní dny na odhad ceny" },
  { n: "1×", l: "týdně přehled zájmu a prohlídek" },
];

export default async function Page() {
  const faqs = (await getFaqs()).slice(0, 5);
  return (
    <>
      <PageHero
        crumbs={[{ name: "Úvod", href: "/" }, { name: "Chci prodat" }]}
        eyebrow="Prodej s makléřem"
        title="Prodáme vaši nemovitost bez zbytečných kroků"
        intro="Od odhadu po předání klíčů. Provizi znáte předem a každý týden víte, kolik lidí nabídku vidělo a kdo přišel na prohlídku."
      />
      <Container className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 lg:grid-cols-12">
        <div className="grid gap-4 sm:gap-6 lg:col-span-7">
          <div className="grid grid-cols-3 gap-2 sm:gap-6">
            {PROMISES.map((p, i) => (
              <Reveal key={p.l} index={i}>
                <Card tone={i === 0 ? "dark" : i === 1 ? "sage" : "sand"} className="h-full p-4 sm:p-6">
                  <p className="font-serif text-3xl sm:text-5xl">{p.n}</p>
                  <p className={`mt-2 text-xs sm:text-sm ${i === 0 ? "opacity-85" : "text-muted"}`}>{p.l}</p>
                </Card>
              </Reveal>
            ))}
          </div>
          <Card as="section" aria-labelledby="postup" className="p-6 sm:p-10">
            <SectionHeading id="postup" eyebrow="Postup" title="Jak prodej probíhá" />
            <ol className="grid gap-4 sm:grid-cols-2">
              {STEPS.map((s, i) => (
                <Reveal as="li" key={s.t} index={i} className="rounded-3xl bg-surface-muted p-5 ring-1 ring-line">
                  <p className="font-serif text-3xl text-accent-strong" aria-hidden="true">
                    0{i + 1}
                  </p>
                  <h3 className="mt-2 text-lg">{s.t}</h3>
                  <p className="mt-1 text-sm text-muted">{s.b}</p>
                </Reveal>
              ))}
            </ol>
          </Card>
        </div>
        <Card as="section" aria-labelledby="odhad" className="scroll-mt-24 self-start p-6 sm:p-8 lg:sticky lg:top-24 lg:col-span-5" id="odhad-formular">
          <Eyebrow>Zdarma a nezávazně</Eyebrow>
          <h2 id="odhad" className="text-2xl sm:text-3xl">
            Chci odhad ceny
          </h2>
          <p className="mb-6 mt-2 text-sm text-muted">Stačí pár údajů. Makléř se ozve na telefon a domluví prohlídku.</p>
          <ValuationForm />
        </Card>
      </Container>
      {faqs.length ? (
        <Container className="mt-4 sm:mt-6">
          <Card as="section" tone="sand" aria-labelledby="dotazy" className="p-6 sm:p-10">
            <SectionHeading id="dotazy" eyebrow="Časté dotazy" title="Co se nás prodávající ptají" />
            <div className="grid gap-3">
              {faqs.map((f) => (
                <details key={f.question} className="group card p-5 open:shadow-card-hover">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                    {f.question}
                    <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-muted transition-transform group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-muted">{f.answer}</p>
                </details>
              ))}
            </div>
          </Card>
          <JsonLd
            data={{
              "@context": "https://schema.org",
              "@type": "FAQPage",
              mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
            }}
          />
        </Container>
      ) : null}
    </>
  );
}
