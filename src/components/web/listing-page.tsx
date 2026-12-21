import { ListingViewList, ViewAwareLink } from "./listing-view";
import Link from "next/link";
import { Suspense } from "react";
import { parseFilters, parsePage, parseSort, parseView } from "@/lib/filters";
import { plural } from "@/lib/format";
import { categoryPlural, categorySlug, offerTypeLabel, type Category, type OfferType } from "@/lib/labels";
import { listPublicListings, listingPins, publicCities } from "@/server/public/listings";
import { Breadcrumbs, type Crumb } from "./breadcrumbs";
import { buttonClass } from "./button";
import { Card, Container } from "./container";
import { FilterPanel } from "./filter-panel";
import { ListingControls } from "./listing-controls";
import { ListingMap } from "./listing-map";
import { PropertyCard } from "./property-card";
import { CardGridSkeleton, EmptyState } from "./states";
import { WatchdogInline } from "./watchdog-inline";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const basePath = (o: OfferType) => (o === "rent" ? "/pronajem" : "/prodej");

const IN_CITY: Record<Category, string> = {
  flat: "Byty",
  house: "Domy",
  land: "Pozemky",
  commercial: "Komerční prostory",
  other: "Ostatní nemovitosti",
};

export function listingHeading(offerType: OfferType, category?: Category, city?: string) {
  const what = category ? IN_CITY[category] : "Nemovitosti";
  const how = offerType === "rent" ? "k pronájmu" : "na prodej";
  return `${what} ${how}${city ? ` – ${city}` : ""}`;
}

export function landingIntro(offerType: OfferType, category: Category | undefined, city: string | undefined): string {
  const what = category ? categoryPlural[category].toLowerCase() : "nemovitosti";
  const where = city ? ` v lokalitě ${city}` : "";
  return offerType === "rent"
    ? `Aktuální ${what} k pronájmu${where}. Každou nabídku jsme prošli osobně, u nájmu uvádíme poplatky, kauci a zda jsou povolena zvířata.`
    : `Aktuální ${what} na prodej${where}. U každé nabídky najdete cenu za m², energetickou třídu, historii ceny a přímý kontakt na makléře.`;
}

type Props = {
  offerType: OfferType;
  category?: Category;
  city?: string;
  searchParams: SearchParams;
};

export function ListingPage({ offerType, category, city, searchParams }: Props) {
  const base = basePath(offerType);
  const crumbs: Crumb[] = [{ name: "Úvod", href: "/" }, { name: offerTypeLabel[offerType], href: category ? base : undefined }];
  if (category) crumbs.push({ name: categoryPlural[category], href: city ? `${base}/${categorySlug[category]}` : undefined });
  if (city) crumbs.push({ name: city });
  const categories: Category[] = ["flat", "house", "land", "commercial"];

  return (
    <>
    <Container className="pt-6">
      <Card className="relative overflow-hidden p-6 sm:p-10">
      <div className="aurora opacity-[0.12]" aria-hidden="true" />
      <div className="relative">
      <Breadcrumbs items={crumbs} />
      <h1 className="mt-4 text-3xl sm:text-5xl">{listingHeading(offerType, category, city)}</h1>
      <p className="mt-3 max-w-2xl text-muted">{landingIntro(offerType, category, city)}</p>
      <nav aria-label="Kategorie" className="-mx-6 mt-6 overflow-x-auto px-6 [scrollbar-width:none] sm:mx-0 sm:px-0">
        <ul className="flex gap-2 text-sm whitespace-nowrap sm:flex-wrap">
          {[undefined, ...categories].map((c) => {
            const active = c === category;
            return (
              <li key={c ?? "vse"}>
                <Link
                  href={c ? `${base}/${categorySlug[c]}` : base}
                  aria-current={active ? "page" : undefined}
                  className={`inline-block rounded-full border px-4 py-1.5 ${active ? "border-primary bg-primary text-on-primary" : "border-line bg-surface hover:border-primary"}`}
                >
                  {c ? categoryPlural[c] : "Vše"}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      </div>
      </Card>
    </Container>
      <Suspense fallback={<Container className="mt-6"><CardGridSkeleton /></Container>}>
        <ListingResults offerType={offerType} category={category} city={city} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ListingResults({ offerType, category, city, searchParams }: Props) {
  const sp = await searchParams;
  const filters = parseFilters(sp);
  if (city) filters.city = city;
  const view = parseView(sp);
  const query = { offerType, category, filters };
  const [result, cities, pins] = await Promise.all([
    listPublicListings({ ...query, sort: parseSort(sp), page: parsePage(sp) }),
    publicCities(),
    view === "mapa" ? listingPins(query) : Promise.resolve([]),
  ]);
  const hasParams = Object.keys(sp).some((k) => !["razeni", "zobrazeni", "strana"].includes(k)) || parsePage(sp) > 1;

  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      const value = Array.isArray(v) ? v[0] : v;
      if (value && k !== "strana" && k !== "zobrazeni") q.set(k, value);
    }
    if (p > 1) q.set("strana", String(p));
    const qs = q.toString();
    return qs ? `?${qs}` : "?";
  };

  const empty = (
    <div className="mt-6">
      <EmptyState title="Takovou nabídku teď nemáme">
        <p>Zkuste uvolnit některý filtr, nebo si nastavte hlídacího psa a dáme vám vědět, jakmile se objeví.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href={basePath(offerType) + (category ? `/${categorySlug[category]}` : "")} className={buttonClass("secondary")}>
            Zrušit filtry
          </Link>
          <a href="#hlidaci-pes" className={buttonClass("primary")}>
            Nastavit hlídacího psa
          </a>
        </div>
      </EmptyState>
    </div>
  );

  const list =
    result.items.length === 0 ? (
      empty
    ) : (
      <ListingViewList>
        {result.items.map((l, i) => (
          <li key={l.slug}>
            <PropertyCard listing={l} priority={i < 3} layout="list" />
          </li>
        ))}
      </ListingViewList>
    );

  const pagination =
    result.pages > 1 ? (
      <nav aria-label="Stránkování" className="mt-12 flex flex-wrap items-center justify-center gap-2 text-sm">
        {result.page > 1 ? (
          <ViewAwareLink href={href(result.page - 1)} rel="prev" className="rounded-full border border-line bg-surface px-4 py-2 hover:border-ink/40">
            ← Předchozí
          </ViewAwareLink>
        ) : null}
        {Array.from({ length: result.pages }, (_, i) => i + 1).map((p) => (
          <ViewAwareLink
            key={p}
            href={href(p)}
            aria-current={p === result.page ? "page" : undefined}
            className={`min-w-10 rounded-full border px-3 py-2 text-center ${p === result.page ? "border-ink bg-ink text-surface" : "border-line bg-surface hover:border-ink/40"}`}
          >
            {p}
          </ViewAwareLink>
        ))}
        {result.page < result.pages ? (
          <ViewAwareLink href={href(result.page + 1)} rel="next" className="rounded-full border border-line bg-surface px-4 py-2 hover:border-ink/40">
            Další →
          </ViewAwareLink>
        ) : null}
      </nav>
    ) : null;

  return (
    <>
      {/* Kombinace filtrů nad rámec typ + město se neindexují; canonical zůstává na vstupní stránce. */}
      {hasParams ? <meta name="robots" content="noindex, follow" /> : null}
      <Container className="z-30 mt-4 sm:sticky sm:top-[5.25rem]">
        <div className="card flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2.5 sm:px-4">
          <FilterPanel cities={city ? [] : cities} showDispositions={!category || category === "flat"} showPets={offerType === "rent"} resultCount={result.total} />
          <div className="flex flex-wrap items-center gap-3">
            <p aria-live="polite" className="hidden text-sm text-muted md:block">
              <strong className="text-ink">{result.total}</strong> {plural(result.total, "nabídka", "nabídky", "nabídek")}
            </p>
            <ListingControls />
          </div>
        </div>
      </Container>
      {view === "mapa" ? (
        <Container className="mt-4">
          <ListingMap pins={pins} total={result.total}>
            {result.items.length === 0 ? (
              <p className="p-4 text-sm text-muted">Filtru neodpovídá žádná nabídka.</p>
            ) : (
              <ul className="grid gap-3">
                {result.items.map((l) => (
                  <li key={l.slug}>
                    <PropertyCard listing={l} layout="compact" />
                  </li>
                ))}
              </ul>
            )}
            {pagination}
          </ListingMap>
          <WatchdogInline offerType={offerType} category={category} filters={filters} />
        </Container>
      ) : (
        <Container>
          {list}
          {pagination}
          <WatchdogInline offerType={offerType} category={category} filters={filters} />
        </Container>
      )}
    </>
  );
}
