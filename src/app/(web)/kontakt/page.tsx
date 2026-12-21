import type { Metadata } from "next";
import { Reveal } from "@/components/motion/reveal";
import { Card, Container, Eyebrow } from "@/components/web/container";
import { PageHero } from "@/components/web/page-hero";
import { ContactForm } from "@/components/forms/contact-form";
import { JsonLd } from "@/components/web/json-ld";
import { getAgency, getBranches } from "@/server/public/content";
import { siteUrl } from "@/lib/env";

export const metadata: Metadata = {
  title: "Kontakt",
  description: "Pobočky v Praze a Brně, telefon a e-mail. Napište nám a ozveme se nejpozději další pracovní den.",
  alternates: { canonical: "/kontakt" },
};

export default async function Page() {
  const [agency, branches] = await Promise.all([getAgency(), getBranches()]);
  return (
    <>
      <PageHero
        crumbs={[{ name: "Úvod", href: "/" }, { name: "Kontakt" }]}
        eyebrow="Kontakt"
        title="Ozvěte se nám"
        intro="Zavolejte na pobočku, nebo napište – odpovídáme nejpozději další pracovní den."
      />
      <Container className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 lg:grid-cols-12">
        <div className="grid gap-4 sm:gap-6 lg:col-span-5">
          {branches.map((b, i) => (
            <Reveal key={b.name} index={i}>
              <Card tone={i === 0 ? "dark" : "sage"} className="p-6 sm:p-8">
                <h2 className="text-2xl">{b.name}</h2>
                <address className={`mt-3 space-y-1 not-italic ${i === 0 ? "opacity-90" : ""}`}>
                  <p>{b.address}</p>
                  {b.phone ? (
                    <p>
                      <a href={`tel:${b.phone.replace(/\s/g, "")}`} className="font-semibold hover:underline">
                        {b.phone}
                      </a>
                    </p>
                  ) : null}
                  {b.email ? (
                    <p>
                      <a href={`mailto:${b.email}`} className="hover:underline">
                        {b.email}
                      </a>
                    </p>
                  ) : null}
                </address>
                <p className={`mt-4 text-sm ${i === 0 ? "opacity-75" : "text-muted"}`}>Po–Pá 9–18 h, jindy po domluvě.</p>
              </Card>
            </Reveal>
          ))}
          <Card className="p-6 text-sm text-muted">
            <p className="font-semibold text-ink">{agency.name}</p>
            <p>IČO {agency.ico}</p>
            <p className="mt-2">Realitní zprostředkovatel podle zákona č. 39/2020 Sb., pojištěný pro případ odpovědnosti za škodu.</p>
          </Card>
        </div>
        <Card as="section" aria-labelledby="napiste" className="p-6 sm:p-10 lg:col-span-7">
          <Eyebrow>Formulář</Eyebrow>
          <h2 id="napiste" className="mb-6 text-2xl sm:text-3xl">
            Napište nám
          </h2>
          <ContactForm />
        </Card>
      </Container>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "RealEstateAgent",
          name: agency.name,
          url: siteUrl(),
          logo: `${siteUrl()}/brand/icon-512.png`,
          email: agency.email || undefined,
          location: branches.map((b) => ({ "@type": "Place", name: b.name, address: b.address ?? undefined, telephone: b.phone ?? undefined })),
        }}
      />
    </>
  );
}
