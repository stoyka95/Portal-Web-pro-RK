import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { citySlug } from "@/lib/filters";
import { categorySlug, type Category, type OfferType } from "@/lib/labels";
import { cityCombos, publicCities } from "@/server/public/listings";
import { ListingPage, landingIntro, listingHeading, type SearchParams } from "./listing-page";

export const categoryBySlug = Object.fromEntries(Object.entries(categorySlug).map(([k, v]) => [v, k])) as Record<string, Category>;

export type CityProps = { params: Promise<{ kategorie: string; mesto: string }>; searchParams: SearchParams };

const base = (o: OfferType) => (o === "rent" ? "/pronajem" : "/prodej");

export async function cityParams(offerType: OfferType) {
  const combos = await cityCombos();
  return combos.filter((c) => c.offerType === offerType).map((c) => ({ kategorie: categorySlug[c.category], mesto: citySlug(c.city) }));
}

async function resolve(params: CityProps["params"]) {
  const { kategorie, mesto } = await params;
  const category = categoryBySlug[kategorie];
  const city = (await publicCities()).find((c) => citySlug(c) === mesto);
  return category && city ? { category, city, kategorie, mesto } : null;
}

export async function cityMetadata(offerType: OfferType, params: CityProps["params"]): Promise<Metadata> {
  const r = await resolve(params);
  if (!r) return {};
  const combos = await cityCombos();
  const has = combos.some((c) => c.offerType === offerType && c.category === r.category && c.city === r.city);
  const title = listingHeading(offerType, r.category, r.city);
  return {
    title,
    description: landingIntro(offerType, r.category, r.city).slice(0, 160),
    alternates: { canonical: `${base(offerType)}/${r.kategorie}/${r.mesto}` },
    // Prázdná kombinace se neindexuje.
    robots: has ? undefined : { index: false, follow: true },
  };
}

export async function CityLanding({ offerType, params, searchParams }: CityProps & { offerType: OfferType }) {
  const r = await resolve(params);
  if (!r) notFound();
  return <ListingPage offerType={offerType} category={r.category} city={r.city} searchParams={searchParams} />;
}
