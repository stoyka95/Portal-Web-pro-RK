import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListingPage, listingHeading, type SearchParams } from "@/components/web/listing-page";
import { categorySlug, type Category } from "@/lib/labels";

const bySlug = Object.fromEntries(Object.entries(categorySlug).map(([k, v]) => [v, k])) as Record<string, Category>;

export function generateStaticParams() {
  return Object.values(categorySlug).map((kategorie) => ({ kategorie }));
}

type Props = { params: Promise<{ kategorie: string }>; searchParams: SearchParams };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kategorie } = await params;
  const category = bySlug[kategorie];
  if (!category) return {};
  return { title: listingHeading("rent", category), alternates: { canonical: `/pronajem/${kategorie}` } };
}

export default async function Page({ params, searchParams }: Props) {
  const { kategorie } = await params;
  const category = bySlug[kategorie];
  if (!category) notFound();
  return <ListingPage offerType="rent" category={category} searchParams={searchParams} />;
}
