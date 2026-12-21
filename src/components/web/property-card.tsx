import Link from "next/link";
import { formatArea, formatPrice, pricePerM2 } from "@/lib/format";
import { categoryLabel, subtypeLabel } from "@/lib/labels";
import type { PublicListingSummary } from "@/server/public/types";
import { ListingBadges } from "./badges";
import { CardPhotos } from "./card-photos";
import { FavoriteButton } from "./favorite-button";

export function listingFacts(l: Pick<PublicListingSummary, "category" | "subtype" | "usableArea" | "plotArea">): string[] {
  const facts: string[] = [];
  if (l.category === "flat" && l.subtype) facts.push(l.subtype);
  else if (l.subtype) facts.push(subtypeLabel[l.subtype] ?? l.subtype);
  else facts.push(categoryLabel[l.category].toLowerCase());
  if (l.usableArea) facts.push(formatArea(l.usableArea));
  if (l.plotArea && l.category !== "flat") facts.push(`pozemek ${formatArea(l.plotArea)}`);
  return facts;
}

export function PropertyCard({
  listing,
  priority = false,
  layout = "grid",
}: {
  listing: PublicListingSummary;
  priority?: boolean;
  layout?: "grid" | "row";
}) {
  const perM2 = listing.category !== "land" ? pricePerM2(listing.priceCzk, listing.usableArea) : pricePerM2(listing.priceCzk, listing.plotArea);
  const location = [listing.city, listing.district].filter(Boolean).join(" – ");
  return (
    <article className={layout === "row" ? "grid gap-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : ""}>
      <div className="relative">
        <CardPhotos photos={listing.photos} title={listing.title} priority={priority} />
        <div className="pointer-events-none absolute inset-x-2 top-2 flex items-start justify-between gap-2">
          <ListingBadges listing={listing} />
          <FavoriteButton slug={listing.slug} title={listing.title} className="pointer-events-auto ml-auto" />
        </div>
      </div>
      <div className={layout === "row" ? "self-center" : "mt-4"}>
        <h3 className="text-xl leading-snug">
          <Link href={`/nemovitost/${listing.slug}`} className="hover:text-primary hover:underline">
            {listing.title}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-muted">{location}</p>
        <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-lg font-semibold">{formatPrice(listing.priceCzk, listing.priceNote, listing.offerType)}</span>
          {perM2 && listing.offerType === "sale" ? <span className="text-sm text-muted">{perM2}</span> : null}
        </p>
        <p className="mt-1 text-sm">{listingFacts(listing).join(" · ")}</p>
      </div>
    </article>
  );
}

export function PropertyGrid({ items, priorityFirst = false }: { items: PublicListingSummary[]; priorityFirst?: boolean }) {
  return (
    <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((l, i) => (
        <li key={l.slug}>
          <PropertyCard listing={l} priority={priorityFirst && i < 3} />
        </li>
      ))}
    </ul>
  );
}
