import Link from "next/link";
import { Suspense } from "react";
import { categoryPlural, categorySlug, offerTypeLabel, type Category, type OfferType } from "@/lib/labels";
import { plural } from "@/lib/format";
import { listPublicListings } from "@/server/public/listings";
import type { ListingSort } from "@/server/public/types";
import { buttonClass } from "./button";
import { Breadcrumbs, type Crumb } from "./breadcrumbs";
import { Container } from "./container";
import { ListingControls } from "./listing-controls";
import { PropertyCard } from "./property-card";
import { CardGridSkeleton, EmptyState } from "./states";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const SORT_MAP: Record<string, ListingSort> = {
  cena: "price_asc",
  "cena-desc": "price_desc",
  "cena-m2": "price_m2",
  plocha: "area_desc",
};

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const basePath = (o: OfferType) => (o === "rent" ? "/pronajem" : "/prodej");

export function listingHeading(offerType: OfferType, category?: Category) {
  const what = category ? categoryPlural[category].toLowerCase() : "nemovitosti";
  return offerType === "rent" ? `Pronájem – ${what}` : `Prodej – ${what}`;
}

export function ListingPage({
  offerType,
  category,
  searchParams,
}: {
  offerType: OfferType;
  category?: Category;
  searchParams: SearchParams;
}) {
  const base = basePath(offerType);
  const crumbs: Crumb[] = [{ name: "Úvod", href: "/" }, { name: offerTypeLabel[offerType], href: category ? base : undefined }];
  if (category) crumbs.push({ name: categoryPlural[category] });
  const categories: Category[] = ["flat", "house", "land", "commercial"];

  return (
    <Container className="py-10">
      <Breadcrumbs items={crumbs} />
      <h1 className="mt-4 text-4xl sm:text-5xl">{listingHeading(offerType, category)}</h1>
      <nav aria-label="Kategorie" className="mt-6">
        <ul className="flex flex-wrap gap-2 text-sm">
          <li>
            <Link
              href={base}
              aria-current={!category ? "page" : undefined}
              className={`inline-block rounded-full border px-4 py-1.5 ${!category ? "border-primary bg-primary text-on-primary" : "border-line bg-surface hover:border-primary"}`}
            >
              Vše
            </Link>
          </li>
          {categories.map((c) => (
            <li key={c}>
              <Link
                href={`${base}/${categorySlug[c]}`}
                aria-current={category === c ? "page" : undefined}
                className={`inline-block rounded-full border px-4 py-1.5 ${category === c ? "border-primary bg-primary text-on-primary" : "border-line bg-surface hover:border-primary"}`}
              >
                {categoryPlural[c]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <Suspense fallback={<div className="mt-10"><CardGridSkeleton /></div>}>
        <ListingResults offerType={offerType} category={category} searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function ListingResults({
  offerType,
  category,
  searchParams,
}: {
  offerType: OfferType;
  category?: Category;
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const sortKey = first(sp.razeni) ?? "";
  const page = Number.parseInt(first(sp.strana) ?? "1", 10) || 1;
  const city = first(sp.mesto)?.slice(0, 60);
  const priceMax = Number.parseInt(first(sp.cena_do) ?? "", 10) || undefined;
  const list = first(sp.zobrazeni) === "seznam";

  const result = await listPublicListings({ offerType, category, city, priceMax, sort: SORT_MAP[sortKey], page });
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      const value = first(v);
      if (value && k !== "strana") q.set(k, value);
    }
    if (p > 1) q.set("strana", String(p));
    const qs = q.toString();
    return qs ? `?${qs}` : "?";
  };

  return (
    <>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
        <p aria-live="polite" className="text-sm">
          <strong>{result.total}</strong> {plural(result.total, "nabídka", "nabídky", "nabídek")}
          {city ? <> · {city}</> : null}
          {priceMax ? <> · do {priceMax.toLocaleString("cs-CZ")} Kč</> : null}
        </p>
        <ListingControls />
      </div>
      {result.items.length === 0 ? (
        <div className="mt-10">
          <EmptyState title="Takovou nabídku teď nemáme">
            <p>Zkuste uvolnit filtr, nebo si nastavte hlídacího psa a dáme vám vědět, jakmile se objeví.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href={basePath(offerType)} className={buttonClass("secondary")}>
                Zrušit filtry
              </Link>
              <Link href="/hlidaci-pes" className={buttonClass("primary")}>
                Nastavit hlídacího psa
              </Link>
            </div>
          </EmptyState>
        </div>
      ) : (
        <ul className={list ? "mt-8 grid gap-10" : "mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3"}>
          {result.items.map((l, i) => (
            <li key={l.slug}>
              <PropertyCard listing={l} priority={i < 3} layout={list ? "row" : "grid"} />
            </li>
          ))}
        </ul>
      )}
      {result.pages > 1 ? (
        <nav aria-label="Stránkování" className="mt-12 flex flex-wrap items-center justify-center gap-2 text-sm">
          {result.page > 1 ? (
            <Link href={href(result.page - 1)} rel="prev" className="rounded-md border border-line bg-surface px-3 py-2 hover:border-primary">
              ← Předchozí
            </Link>
          ) : null}
          {Array.from({ length: result.pages }, (_, i) => i + 1).map((p) => (
            <Link
              key={p}
              href={href(p)}
              aria-current={p === result.page ? "page" : undefined}
              className={`min-w-10 rounded-md border px-3 py-2 text-center ${p === result.page ? "border-primary bg-primary text-on-primary" : "border-line bg-surface hover:border-primary"}`}
            >
              {p}
            </Link>
          ))}
          {result.page < result.pages ? (
            <Link href={href(result.page + 1)} rel="next" className="rounded-md border border-line bg-surface px-3 py-2 hover:border-primary">
              Další →
            </Link>
          ) : null}
        </nav>
      ) : null}
    </>
  );
}
