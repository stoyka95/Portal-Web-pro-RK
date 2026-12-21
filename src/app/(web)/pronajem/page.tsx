import type { Metadata } from "next";
import { ListingPage, type SearchParams } from "@/components/web/listing-page";

export const metadata: Metadata = {
  title: "Pronájem nemovitostí",
  description: "Pronájem bytů, domů, pozemků a komerčních prostor. Ověřené nabídky s fotkami, cenou za m² a energetickou třídou.",
  alternates: { canonical: "/pronajem" },
};

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return <ListingPage offerType="rent" searchParams={searchParams} />;
}
