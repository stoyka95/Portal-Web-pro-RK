import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/motion/reveal";
import { Container } from "@/components/web/container";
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
              <Link
                href={`/makleri/${m.slug}`}
                className="card card-hover group flex h-full items-center gap-5 p-5 sm:p-6"
              >
                {m.avatar ? (
                  <Image
                    src={m.avatar}
                    alt=""
                    width={96}
                    height={96}
                    className="size-24 shrink-0 rounded-full bg-sand ring-4 ring-sage"
                  />
                ) : null}
                <div>
                  <h2 className="text-xl group-hover:text-primary">{m.name}</h2>
                  <p className="text-sm text-muted">{m.position}</p>
                  {m.branch ? (
                    <p className="mt-2 inline-block rounded-full bg-surface-muted px-3 py-1 text-xs ring-1 ring-line">
                      {m.branch}
                    </p>
                  ) : null}
                </div>
              </Link>
            </Reveal>
          ))}
        </ul>
      </Container>
    </>
  );
}
