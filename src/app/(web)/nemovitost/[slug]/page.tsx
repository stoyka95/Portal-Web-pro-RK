import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EnergyLabel, ListingBadges } from "@/components/web/badges";
import { Breadcrumbs } from "@/components/web/breadcrumbs";
import { buttonClass } from "@/components/web/button";
import { Container } from "@/components/web/container";
import { FavoriteButton } from "@/components/web/favorite-button";
import { Gallery } from "@/components/web/gallery";
import { MortgageCalculator } from "@/components/web/mortgage-calculator";
import { PropertyGrid, listingFacts } from "@/components/web/property-card";
import { ShareActions } from "@/components/web/share-actions";
import { formatArea, formatCzk, formatDate, formatPrice, pricePerM2 } from "@/lib/format";
import {
  categoryPlural,
  categorySlug,
  conditionLabel,
  constructionLabel,
  furnishedLabel,
  offerTypeLabel,
  ownershipLabel,
} from "@/lib/labels";
import { getGoneListing, getPublicListing, publicSlugs, similarListings } from "@/server/public/listings";
import type { GoneListing, PublicListingDetail } from "@/server/public/types";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const slugs = await publicSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const l = await getPublicListing(slug);
  if (!l) {
    const gone = await getGoneListing(slug);
    return gone ? { title: `${gone.title} – nabídka skončila`, robots: { index: false } } : {};
  }
  const price = formatPrice(l.priceCzk, l.priceNote, l.offerType);
  return {
    title: l.title,
    description: `${l.title}. ${price}. ${l.summary ?? ""}`.slice(0, 160),
    alternates: { canonical: `/nemovitost/${l.slug}` },
    openGraph: { title: l.title, images: l.photos[0] ? [{ url: l.photos[0].src, alt: l.photos[0].alt }] : [] },
  };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const listing = await getPublicListing(slug);
  if (listing) return <Detail l={listing} />;
  const gone = await getGoneListing(slug);
  if (gone) return <Gone l={gone} />;
  notFound();
}

function base(offerType: string) {
  return offerType === "rent" ? "/pronajem" : "/prodej";
}

async function Gone({ l }: { l: GoneListing }) {
  const similar = await similarListings(l, 3);
  const verb = l.status === "rented" ? "pronajata" : l.status === "sold" ? "prodána" : "stažena z nabídky";
  return (
    <Container className="py-14">
      <p className="text-sm font-semibold uppercase tracking-wider text-accent">Nabídka skončila</p>
      <h1 className="mt-2 text-4xl">{l.title}</h1>
      <p className="mt-3 max-w-prose text-muted">Tato nemovitost už byla {verb}. Podívejte se na podobné nabídky, nebo si nastavte hlídacího psa.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href={`${base(l.offerType)}/${categorySlug[l.category]}`} className={buttonClass("primary")}>
          {categoryPlural[l.category]} – {offerTypeLabel[l.offerType].toLowerCase()}
        </Link>
        <Link href="/hlidaci-pes" className={buttonClass("secondary")}>
          Nastavit hlídacího psa
        </Link>
      </div>
      {similar.length ? (
        <section aria-labelledby="podobne" className="mt-16">
          <h2 id="podobne" className="mb-6 text-3xl">
            Podobné nabídky
          </h2>
          <PropertyGrid items={similar} />
        </section>
      ) : null}
    </Container>
  );
}

function Param({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div className="flex justify-between gap-4 border-b border-line py-2.5 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

async function Detail({ l }: { l: PublicListingDetail }) {
  const similar = await similarListings(l, 3);
  const location = [l.city, l.district].filter(Boolean).join(" – ");
  const perM2 = pricePerM2(l.priceCzk, l.category === "land" ? l.plotArea : l.usableArea);
  const building = l.category !== "land" && l.category !== "other";
  const floor = l.floor != null ? (l.floorsTotal ? `${l.floor}. z ${l.floorsTotal}` : `${l.floor}.`) : null;

  return (
    <>
      <Container className="py-8">
        <Breadcrumbs
          items={[
            { name: "Úvod", href: "/" },
            { name: offerTypeLabel[l.offerType], href: base(l.offerType) },
            { name: categoryPlural[l.category], href: `${base(l.offerType)}/${categorySlug[l.category]}` },
            { name: l.title },
          ]}
        />
        <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <ListingBadges listing={l} />
            <h1 className="mt-3 text-3xl sm:text-5xl">{l.title}</h1>
            <p className="mt-2 text-muted">
              {location}
              {l.region ? `, ${l.region}` : ""} · č. {l.refCode}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <FavoriteButton slug={l.slug} title={l.title} className="ring-1 ring-line" />
            <ShareActions title={l.title} />
          </div>
        </div>
        <div className="mt-6">
          <Gallery photos={l.photos} title={l.title} />
        </div>
      </Container>

      <Container className="grid gap-12 pb-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-12">
          <section aria-labelledby="cena">
            <h2 id="cena" className="sr-only">
              Cena
            </h2>
            <p className="font-serif text-4xl">{formatPrice(l.priceCzk, l.priceNote, l.offerType)}</p>
            <p className="mt-1 text-sm text-muted">
              {[perM2, l.priceNote && l.priceCzk != null ? l.priceNote : null].filter(Boolean).join(" · ")}
            </p>
            {l.feesCzk || l.depositCzk ? (
              <p className="mt-2 text-sm">
                {l.feesCzk ? <>Poplatky {formatCzk(l.feesCzk)}/měsíc. </> : null}
                {l.depositCzk ? <>Vratná kauce {formatCzk(l.depositCzk)}.</> : null}
              </p>
            ) : null}
            <p className="mt-4 text-lg">{listingFacts(l).join(" · ")}</p>
          </section>

          {l.description ? (
            <section aria-labelledby="popis">
              <h2 id="popis" className="mb-4 text-2xl">
                Popis
              </h2>
              <div className="max-w-prose space-y-4 leading-relaxed">
                {l.description.split(/\n{2,}/).map((p) => (
                  <p key={p.slice(0, 40)}>{p}</p>
                ))}
              </div>
            </section>
          ) : null}

          <section aria-labelledby="parametry" className="grid gap-10 md:grid-cols-2">
            <div>
              <h2 id="parametry" className="mb-3 text-2xl">
                Parametry
              </h2>
              <dl>
                <Param label="Číslo nabídky" value={l.refCode} />
                <Param label="Užitná plocha" value={l.usableArea ? formatArea(l.usableArea) : null} />
                <Param label="Pozemek" value={l.plotArea ? formatArea(l.plotArea) : null} />
                <Param label="Podlaží" value={floor} />
                <Param label="Vlastnictví" value={l.ownership ? ownershipLabel[l.ownership] : null} />
                <Param label="Stavba" value={l.construction ? constructionLabel[l.construction] : null} />
                <Param label="Stav" value={l.condition ? conditionLabel[l.condition] : null} />
                <Param label="Vybavení" value={l.furnished ? furnishedLabel[l.furnished] : null} />
                <Param label="Zvířata" value={l.petsAllowed == null ? null : l.petsAllowed ? "povolena" : "nepovolena"} />
                <Param label="K dispozici od" value={l.availableFrom ? formatDate(l.availableFrom) : null} />
              </dl>
            </div>
            <div className="space-y-8">
              {l.features.length ? (
                <div>
                  <h2 className="mb-3 text-2xl">Vybavení a příslušenství</h2>
                  <ul className="flex flex-wrap gap-2">
                    {l.features.map((f) => (
                      <li key={f} className="rounded-full bg-sand px-3 py-1 text-sm">
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {building ? (
                <div>
                  <h2 className="mb-3 text-2xl">Energetická náročnost</h2>
                  <EnergyLabel energyClass={l.energyClass} note={l.energyNote} />
                </div>
              ) : null}
            </div>
          </section>

          {l.floorplans.length ? (
            <section aria-labelledby="pudorys">
              <h2 id="pudorys" className="mb-4 text-2xl">
                Půdorys
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {l.floorplans.map((f) => (
                  <div key={f.src} className="relative aspect-[4/3] overflow-hidden rounded-md border border-line bg-surface">
                    <Image src={f.src} alt={f.alt} fill sizes="50vw" className="object-contain" />
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {l.priceHistory.length ? (
            <section aria-labelledby="historie">
              <h2 id="historie" className="mb-3 text-2xl">
                Historie ceny
              </h2>
              <table className="w-full max-w-md text-sm">
                <thead className="text-left text-muted">
                  <tr>
                    <th className="py-2 font-normal">Datum</th>
                    <th className="py-2 text-right font-normal">Cena</th>
                  </tr>
                </thead>
                <tbody>
                  {l.priceHistory.map((h) => (
                    <tr key={h.date} className="border-t border-line">
                      <td className="py-2">{formatDate(h.date)}</td>
                      <td className="py-2 text-right line-through decoration-muted">{formatCzk(h.priceCzk)}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-line font-semibold">
                    <td className="py-2">dnes</td>
                    <td className="py-2 text-right">{formatPrice(l.priceCzk, l.priceNote, l.offerType)}</td>
                  </tr>
                </tbody>
              </table>
            </section>
          ) : null}

          <section aria-labelledby="poloha">
            <h2 id="poloha" className="mb-3 text-2xl">
              Poloha
            </h2>
            <p className="text-muted">
              {location}. Přesnou adresu sdělí makléř před prohlídkou. Mapa s přibližnou polohou bude doplněna.
            </p>
          </section>

          {l.offerType === "sale" && l.priceCzk ? <MortgageCalculator price={l.priceCzk} /> : null}
        </div>

        <aside id="zajem" className="lg:sticky lg:top-6 lg:self-start" aria-label="Kontakt na makléře">
          <div className="rounded-lg border border-line bg-surface p-6 shadow-card">
            <h2 className="text-xl">Máte zájem?</h2>
            {l.broker ? (
              <div className="mt-4 flex items-center gap-4">
                {l.broker.avatar ? <Image src={l.broker.avatar} alt="" width={64} height={64} className="h-16 w-16 rounded-full bg-sand" /> : null}
                <div>
                  <p className="font-semibold">{l.broker.name}</p>
                  {l.broker.position ? <p className="text-sm text-muted">{l.broker.position}</p> : null}
                </div>
              </div>
            ) : null}
            <div className="mt-5 grid gap-2">
              {l.broker?.phone ? (
                <a href={`tel:${l.broker.phone.replace(/\s/g, "")}`} className={buttonClass("primary")}>
                  Zavolat {l.broker.phone}
                </a>
              ) : null}
              {l.broker ? (
                <a href={`mailto:${l.broker.email}?subject=${encodeURIComponent(`Dotaz: ${l.title} (${l.refCode})`)}`} className={buttonClass("secondary")}>
                  Napsat e-mail
                </a>
              ) : null}
            </div>
            <p className="mt-4 text-xs text-muted">Formulář dotazu a výběr termínu prohlídky přibudou v další etapě.</p>
          </div>
        </aside>
      </Container>

      {similar.length ? (
        <section aria-labelledby="podobne" className="mt-8 bg-surface py-14 print:hidden">
          <Container>
            <h2 id="podobne" className="mb-8 text-3xl">
              Podobné nabídky
            </h2>
            <PropertyGrid items={similar} />
          </Container>
        </section>
      ) : null}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 p-3 backdrop-blur lg:hidden print:hidden">
        <a href="#zajem" className={buttonClass("primary", "w-full")}>
          Mám zájem
        </a>
      </div>
    </>
  );
}
