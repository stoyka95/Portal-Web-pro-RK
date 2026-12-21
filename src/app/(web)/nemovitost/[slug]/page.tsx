import type { Metadata } from "next";
import { OldPrice } from "@/components/web/old-price";
import Image from "next/image";
import { Reveal } from "@/components/motion/reveal";
import { notFound } from "next/navigation";
import { EnergyLabel, ListingBadges } from "@/components/web/badges";
import { Breadcrumbs } from "@/components/web/breadcrumbs";
import { buttonClass } from "@/components/web/button";
import { Container } from "@/components/web/container";
import { FavoriteButton } from "@/components/web/favorite-button";
import { Gallery } from "@/components/web/gallery";
import { Glass } from "@/components/web/glass";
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
import type { PublicListingDetail } from "@/server/public/types";
import { GoneListingView } from "@/components/web/gone-listing";
import { ApproxMap } from "@/components/web/approx-map";
import { InterestTabs } from "@/components/web/interest-tabs";
import { InquiryForm } from "@/components/forms/inquiry-form";
import { BookingForm } from "@/components/forms/booking-form";
import { JsonLd, breadcrumbLd } from "@/components/web/json-ld";
import { siteUrl } from "@/lib/env";
import Link from "next/link";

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
  if (gone) return <GoneListingView l={gone} />;
  notFound();
}

function baseFor(offerType: string) {
  return offerType === "rent" ? "/pronajem" : "/prodej";
}

function Param({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div className="flex justify-between gap-4 border-b border-line py-2.5 text-sm last:border-b-0">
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

  const base = siteUrl();
  const crumbs = [
    { name: "Úvod", href: "/" },
    { name: offerTypeLabel[l.offerType], href: baseFor(l.offerType) },
    { name: categoryPlural[l.category], href: `${baseFor(l.offerType)}/${categorySlug[l.category]}` },
    { name: l.title, href: `/nemovitost/${l.slug}` },
  ];
  const ld = {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: l.title,
    url: `${base}/nemovitost/${l.slug}`,
    image: l.photos.slice(0, 5).map((p) => `${base}${p.src}`),
    datePosted: l.publishedAt ?? undefined,
    offers:
      l.priceCzk != null
        ? {
            "@type": "Offer",
            price: l.priceCzk,
            priceCurrency: "CZK",
            availability: l.status === "reserved" ? "https://schema.org/LimitedAvailability" : "https://schema.org/InStock",
            businessFunction: l.offerType === "rent" ? "http://purl.org/goodrelations/v1#LeaseOut" : "http://purl.org/goodrelations/v1#Sell",
          }
        : undefined,
  };
  return (
    <>
      <JsonLd data={[ld, breadcrumbLd(crumbs, base)]} />
      <Container className="pt-6">
        <div className="card p-4 sm:p-8">
        <Breadcrumbs
          items={[
            { name: "Úvod", href: "/" },
            { name: offerTypeLabel[l.offerType], href: baseFor(l.offerType) },
            { name: categoryPlural[l.category], href: `${baseFor(l.offerType)}/${categorySlug[l.category]}` },
            { name: l.title },
          ]}
        />
        <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 basis-full">
            <ListingBadges listing={l} />
            {/* Bez vyvažování řádků: nadpis využije celou šířku karty. */}
            <h1 className="mt-3 text-3xl [text-wrap:pretty] sm:text-4xl lg:text-5xl">{l.title}</h1>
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
          <Gallery photos={l.photos} title={l.title} slug={l.slug} />
        </div>
        </div>
      </Container>

      <Container className="mt-4 grid grid-cols-1 gap-4 sm:mt-6 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="min-w-0 space-y-4 sm:space-y-6">
          <Reveal as="section" aria-labelledby="cena" className="card relative overflow-hidden p-6 sm:p-8">
            <h2 id="cena" className="sr-only">
              Cena
            </h2>
            <OldPrice listing={l} className="mb-1 text-base" />
            <p className="font-serif text-4xl text-primary sm:text-5xl">{formatPrice(l.priceCzk, l.priceNote, l.offerType)}</p>
            <p className="mt-1 text-sm text-muted">
              {[perM2, l.priceNote && l.priceCzk != null ? l.priceNote : null].filter(Boolean).join(" · ")}
            </p>
            {l.feesCzk || l.depositCzk ? (
              <p className="mt-2 text-sm">
                {l.feesCzk ? <>Poplatky {formatCzk(l.feesCzk)}/měsíc. </> : null}
                {l.depositCzk ? <>Vratná kauce {formatCzk(l.depositCzk)}.</> : null}
              </p>
            ) : null}
            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Základní údaje">
              {listingFacts(l).map((f) => (
                <li key={f} className="rounded-full bg-surface-muted px-4 py-1.5 text-sm ring-1 ring-line">
                  {f}
                </li>
              ))}
            </ul>
          </Reveal>

          {l.description ? (
            <Reveal as="section" aria-labelledby="popis" className="card p-6 sm:p-8">
              <h2 id="popis" className="mb-4 text-2xl">
                Popis
              </h2>
              <div className="max-w-prose space-y-4 leading-relaxed">
                {l.description.split(/\n{2,}/).map((p) => (
                  <p key={p.slice(0, 40)}>{p}</p>
                ))}
              </div>
            </Reveal>
          ) : null}

          <section aria-labelledby="parametry" className="grid gap-4 sm:gap-6 md:grid-cols-2">
            <Reveal className="card p-6 sm:p-8">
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
            </Reveal>
            <div className="space-y-4 sm:space-y-6">
              {l.features.length ? (
                <Reveal index={1} className="card p-6 sm:p-8">
                  <h2 className="mb-3 text-2xl">Vybavení a příslušenství</h2>
                  <ul className="flex flex-wrap gap-2">
                    {l.features.map((f) => (
                      <li key={f} className="rounded-full bg-sage px-3 py-1 text-sm">
                        {f}
                      </li>
                    ))}
                  </ul>
                </Reveal>
              ) : null}
              {building ? (
                <Reveal index={2} className="card p-6 sm:p-8">
                  <h2 className="mb-3 text-2xl">Energetická náročnost</h2>
                  <EnergyLabel energyClass={l.energyClass} note={l.energyNote} />
                </Reveal>
              ) : null}
            </div>
          </section>

          {l.floorplans.length ? (
            <Reveal as="section" aria-labelledby="pudorys" className="card p-6 sm:p-8">
              <h2 id="pudorys" className="mb-4 text-2xl">
                Půdorys
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {l.floorplans.map((f) => (
                  <div key={f.src} className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-surface-muted ring-1 ring-line">
                    <Image src={f.src} alt={f.alt} fill sizes="50vw" className="object-contain" />
                  </div>
                ))}
              </div>
            </Reveal>
          ) : null}

          {l.priceHistory.length ? (
            <Reveal as="section" aria-labelledby="historie" className="card p-6 sm:p-8">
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
            </Reveal>
          ) : null}

          <Reveal as="section" aria-labelledby="poloha" className="card p-6 sm:p-8">
            <h2 id="poloha" className="mb-3 text-2xl">
              Poloha
            </h2>
            <p className="text-muted">
              {location}. Mapa ukazuje jen přibližnou oblast; přesnou adresu sdělí makléř před prohlídkou.
            </p>
            {l.pin ? <ApproxMap pin={l.pin} label={location} className="mt-5 h-72 overflow-hidden rounded-2xl ring-1 ring-line sm:h-96" /> : null}
          </Reveal>

          {l.offerType === "sale" && l.priceCzk ? <MortgageCalculator price={l.priceCzk} /> : null}
        </div>

        <aside id="zajem" className="min-w-0 scroll-mt-24 lg:self-start" aria-label="Kontakt na makléře">
          <div className="card relative overflow-hidden p-6 sm:p-7">
            <div className="aurora opacity-[0.08]" aria-hidden="true" />
            <div className="relative">
            <h2 className="text-2xl">Máte zájem?</h2>
            {l.broker ? (
              <div className="mt-4 flex items-center gap-4">
                {l.broker.avatar ? <Image src={l.broker.avatar} alt="" width={64} height={64} className="h-16 w-16 rounded-full bg-sand object-cover object-top ring-4 ring-sage" /> : null}
                <div>
                  <p className="font-semibold">{l.broker.name}</p>
                  {l.broker.position ? <p className="text-sm text-muted">{l.broker.position}</p> : null}
                </div>
              </div>
            ) : null}
            <div className="mt-5 flex flex-wrap gap-2">
              {l.broker?.phone ? (
                <a href={`tel:${l.broker.phone.replace(/\s/g, "")}`} className={buttonClass("secondary", "flex-1 px-4")}>
                  {l.broker.phone}
                </a>
              ) : null}
              {l.broker ? (
                <Link href={`/makleri/${l.broker.slug}`} className={buttonClass("secondary", "px-4")}>
                  Profil
                </Link>
              ) : null}
            </div>
            <div className="mt-6 border-t border-line pt-6">
              <InterestTabs viewing={<BookingForm slug={l.slug} />} question={<InquiryForm slug={l.slug} title={l.title} />} />
            </div>
            </div>
          </div>
        </aside>
      </Container>

      {similar.length ? (
        <Container className="mt-4 sm:mt-6 print:hidden">
          <section aria-labelledby="podobne" className="rounded-card bg-sand/70 p-4 sm:p-8">
            <h2 id="podobne" className="mb-6 text-3xl">
              Podobné nabídky
            </h2>
            <PropertyGrid items={similar} />
          </section>
        </Container>
      ) : null}

      <div className="fixed inset-x-3 bottom-3 z-20 flex items-center gap-2 isolate rounded-full p-1.5 pl-5 lg:hidden print:hidden">
        <Glass className="glass-solid" />
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{formatPrice(l.priceCzk, l.priceNote, l.offerType)}</p>
        {l.broker?.phone ? (
          <a
            href={`tel:${l.broker.phone.replace(/\s/g, "")}`}
            aria-label={`Zavolat makléři ${l.broker.name}`}
            className="grid size-11 shrink-0 place-items-center rounded-full ring-1 ring-ink/15 hover:bg-ink/5"
          >
            <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <path d="M4 3h3l1.5 4-2 1.2a9 9 0 0 0 5.3 5.3l1.2-2 4 1.5v3a1.5 1.5 0 0 1-1.6 1.5A14 14 0 0 1 2.5 4.6 1.5 1.5 0 0 1 4 3z" strokeLinejoin="round" />
            </svg>
          </a>
        ) : null}
        <a href="#zajem" className={buttonClass("primary", "shrink-0")}>
          Mám zájem
        </a>
      </div>
    </>
  );
}
