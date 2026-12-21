import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GoneListingView } from "@/components/web/gone-listing";
import { getGoneListing } from "@/server/public/listings";

// Interní stránka: proxy ji vrací pod adresou nabídky se stavem 410.
export const metadata: Metadata = { robots: { index: false, follow: true } };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gone = await getGoneListing(slug);
  if (!gone) notFound();
  return <GoneListingView l={gone} />;
}
