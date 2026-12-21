import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { buttonClass } from "@/components/web/button";
import { Card, Container, SectionHeading } from "@/components/web/container";
import { PageHero } from "@/components/web/page-hero";
import { PropertyGrid } from "@/components/web/property-card";
import { EmptyState } from "@/components/web/states";
import { getBroker, getTeam } from "@/server/public/content";
import { listingsByBroker } from "@/server/public/listings";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await getTeam()).map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = await getBroker((await params).slug);
  if (!m) return {};
  return { title: `${m.name} – ${m.position ?? "makléř"}`, description: (m.bio ?? `${m.name}, ${m.position ?? "makléř"}.`).slice(0, 160), alternates: { canonical: `/makleri/${m.slug}` } };
}

export default async function Page({ params }: Props) {
  const m = await getBroker((await params).slug);
  if (!m) notFound();
  const listings = await listingsByBroker(m.id);
  return (
    <>
      <PageHero
        crumbs={[{ name: "Úvod", href: "/" }, { name: "Makléři", href: "/makleri" }, { name: m.name }]}
        eyebrow={m.branch ?? "Makléř"}
        title={m.name}
        intro={
          <>
            <p className="font-medium text-ink">{m.position}</p>
            {m.bio ? <p className="mt-2">{m.bio}</p> : null}
          </>
        }
        aside={m.avatar ? <Image src={m.avatar} alt="" width={320} height={400} priority className="aspect-[4/5] w-52 rounded-t-[9rem] rounded-b-3xl bg-sand object-cover object-top sm:w-64 lg:w-72" /> : null}
      >
        <div className="mt-6 flex flex-wrap gap-2">
          {m.phone ? (
            <a href={`tel:${m.phone.replace(/\s/g, "")}`} className={buttonClass("primary")}>
              Zavolat {m.phone}
            </a>
          ) : null}
          <a href={`mailto:${m.email}`} className={buttonClass("secondary")}>
            {m.email}
          </a>
        </div>
      </PageHero>
      <Container className="mt-4 sm:mt-6">
        <Card as="section" tone="sand" aria-labelledby="nabidky" className="p-4 sm:p-8">
          <SectionHeading id="nabidky" eyebrow="Nabídky" title={`Co má ${m.name.split(" ")[0]} v nabídce`} />
          {listings.length ? <PropertyGrid items={listings} /> : <EmptyState title="Zrovna nic v nabídce" icon="home">Zavolejte – nové nabídky často přidáváme dřív, než se dostanou na web.</EmptyState>}
        </Card>
      </Container>
    </>
  );
}
