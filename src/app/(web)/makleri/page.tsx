import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/motion/reveal";
import { Container } from "@/components/web/container";
import { Glass } from "@/components/web/glass";
import { PageHero } from "@/components/web/page-hero";
import { getTeam } from "@/server/public/content";

export const metadata: Metadata = {
  title: "Makléři",
  description:
    "Makléři, kteří znají svou čtvrť. Každý má na starosti jen pár nabídek najednou, takže má na vás čas.",
  alternates: { canonical: "/makleri" },
};

export default async function Page() {
  const team = await getTeam();
  return (
    <>
      <PageHero
        crumbs={[{ name: "Úvod", href: "/" }, { name: "Makléři" }]}
        eyebrow="Lidé"
        title="Makléři, kteří znají svou čtvrť"
        intro="Každý z nás má na starosti jen pár nabídek najednou. Proto bereme telefon a víme, co se u nás prodává."
      />
      <Container className="mt-4 sm:mt-6">
        <ul className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
          {team.map((m, i) => (
            <Reveal as="li" key={m.slug} index={i}>
              <article className="card-hover photo-zoom group relative isolate flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-card bg-sand">
                {m.avatar ? (
                  <Image src={m.avatar} alt="" fill sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw" priority={i < 3} className="-z-20 object-cover object-top" />
                ) : null}
                {m.branch ? <p className="glass-chip absolute top-4 left-4 rounded-full px-3 py-1.5 text-xs font-medium">{m.branch}</p> : null}
                {m.phone ? (
                  <a
                    href={`tel:${m.phone.replace(/\s/g, "")}`}
                    aria-label={`Zavolat: ${m.name}`}
                    className="glass-chip absolute top-3 right-3 z-10 grid size-11 place-items-center rounded-full transition-colors hover:text-primary"
                  >
                    <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                      <path d="M4 3h3l1.5 4-2 1.2a9 9 0 0 0 5.3 5.3l1.2-2 4 1.5v3a1.5 1.5 0 0 1-1.6 1.5A14 14 0 0 1 2.5 4.6 1.5 1.5 0 0 1 4 3z" strokeLinejoin="round" />
                    </svg>
                  </a>
                ) : null}
                <div className="relative isolate m-3 rounded-2xl p-5 text-on-primary">
                  <Glass tone="dark" />
                  <h2 className="text-2xl">
                    <Link href={`/makleri/${m.slug}`}>{m.name}</Link>
                  </h2>
                  <p className="mt-0.5 text-sm opacity-90">{m.position}</p>
                  {m.bio ? <p className="mt-3 border-t border-on-primary/25 pt-3 text-sm leading-relaxed">{m.bio}</p> : null}
                </div>
                {/* Celá karta je odkaz; jméno výš je pro klávesnici a čtečky. */}
                <Link href={`/makleri/${m.slug}`} tabIndex={-1} aria-hidden="true" className="absolute inset-0" />
              </article>
            </Reveal>
          ))}
        </ul>
        <p className="mt-6 px-2 text-xs text-muted">Jména jsou smyšlená a fotky ilustrační.</p>
      </Container>
    </>
  );
}
