import Image from "next/image";
import { formatArea, formatPrice, pricePerM2 } from "@/lib/format";
import { categoryLabel, subtypeLabel } from "@/lib/labels";
import type { PublicListingSummary } from "@/server/public/types";
import { ListingBadges } from "./badges";
import { CardPhotos } from "./card-photos";
import { FavoriteButton } from "./favorite-button";
import { DetailLink } from "./detail-link";
import { OldPrice } from "./old-price";
import { Reveal } from "@/components/motion/reveal";

export function listingFacts(
  l: Pick<
    PublicListingSummary,
    "category" | "subtype" | "usableArea" | "plotArea"
  >,
): string[] {
  const facts: string[] = [];
  if (l.category === "flat" && l.subtype) facts.push(l.subtype);
  else if (l.subtype) facts.push(subtypeLabel[l.subtype] ?? l.subtype);
  else facts.push(categoryLabel[l.category].toLowerCase());
  if (l.usableArea) facts.push(formatArea(l.usableArea));
  if (l.plotArea && l.category !== "flat")
    facts.push(`pozemek ${formatArea(l.plotArea)}`);
  return facts;
}

export function PropertyCard({
  listing,
  priority = false,
  layout = "grid",
  preview = false,
}: {
  listing: PublicListingSummary;
  priority?: boolean;
  /** `list`: mřížka, nebo řádek uvnitř seznamu s `data-view="seznam"` (viz ListingViewList). */
  layout?: "grid" | "list" | "compact";
  /** Náhled v administraci: bez odkazu a bez oblíbených. */
  preview?: boolean;
}) {
  const perM2 =
    listing.category !== "land"
      ? pricePerM2(listing.priceCzk, listing.usableArea)
      : pricePerM2(listing.priceCzk, listing.plotArea);
  const location = [listing.city, listing.district].filter(Boolean).join(" – ");
  if (layout === "compact") {
    const photo = listing.photos[0];
    return (
      <article className="group/card relative flex gap-3 rounded-2xl p-2 transition-colors hover:bg-surface-muted">
        <div className="relative aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-xl bg-sand">
          {photo ? (
            <Image
              src={photo.src}
              alt=""
              fill
              sizes="112px"
              className="object-cover"
            />
          ) : null}
        </div>
        <div className="min-w-0 py-0.5">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-semibold">
              {formatPrice(
                listing.priceCzk,
                listing.priceNote,
                listing.offerType,
              )}
            </span>
            <OldPrice listing={listing} percent={false} className="text-xs" />
          </p>
          <h3 className="mt-0.5 line-clamp-2 font-sans text-sm leading-snug tracking-normal">
            <DetailLink
              slug={listing.slug}
              className="after:absolute after:inset-0 hover:text-primary"
            >
              {listing.title}
            </DetailLink>
          </h3>
          <p className="mt-1 truncate text-xs text-muted">
            {[location, ...listingFacts(listing).slice(1)].join(" · ")}
          </p>
        </div>
      </article>
    );
  }
  return (
    <article
      className={`card card-hover group/card relative h-full p-2.5 flex flex-col ${layout === "list" ? "sm:group-data-[view=seznam]/list:grid sm:group-data-[view=seznam]/list:grid-cols-[17rem_minmax(0,1fr)] sm:group-data-[view=seznam]/list:gap-5 lg:group-data-[view=seznam]/list:grid-cols-[21rem_minmax(0,1fr)]" : ""}`}
    >
      <div className="relative">
        <CardPhotos
          photos={listing.photos}
          title={listing.title}
          priority={priority}
          slug={preview ? undefined : listing.slug}
        />
        <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-start justify-between gap-2">
          <ListingBadges listing={listing} />
          {preview ? null : (
            <FavoriteButton
              slug={listing.slug}
              title={listing.title}
              className="pointer-events-auto ml-auto"
            />
          )}
        </div>
      </div>
      <div
        className={
          layout === "list"
            ? "flex flex-1 flex-col px-3 pb-3 pt-4 sm:group-data-[view=seznam]/list:py-4 sm:group-data-[view=seznam]/list:pl-0 sm:group-data-[view=seznam]/list:pr-4"
            : "flex flex-1 flex-col px-3 pb-3 pt-4"
        }
      >
        <p className="text-xs font-medium uppercase tracking-wider text-muted">
          {location}
        </p>
        <h3
          className={`mt-1.5 leading-snug text-lg ${layout === "list" ? "sm:group-data-[view=seznam]/list:text-xl" : ""}`}
        >
          {preview ? (
            listing.title
          ) : (
            <DetailLink
              slug={listing.slug}
              className="hover:text-primary hover:underline underline-offset-4"
            >
              {listing.title}
            </DetailLink>
          )}
        </h3>
        <ul
          className="mt-3 flex flex-wrap gap-1.5 text-xs"
          aria-label="Parametry"
        >
          {listingFacts(listing).map((f) => (
            <li
              key={f}
              className="rounded-full bg-surface-muted px-2.5 py-1 ring-1 ring-line"
            >
              {f}
            </li>
          ))}
        </ul>
        <OldPrice listing={listing} className="mt-auto pt-4 text-sm" />
        <p
          className={`flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 ${listing.previousPriceCzk ? "pt-0.5" : "mt-auto pt-4"}`}
        >
          <span className="font-serif text-xl text-primary">
            {formatPrice(
              listing.priceCzk,
              listing.priceNote,
              listing.offerType,
            )}
          </span>
          {perM2 && listing.offerType === "sale" ? (
            <span className="text-xs text-muted">{perM2}</span>
          ) : null}
        </p>
        {layout === "list" && !preview ? (
          <p className="mt-3 hidden items-center gap-2 border-t border-line pt-3 text-sm font-medium text-primary sm:group-data-[view=seznam]/list:flex">
            <DetailLink
              slug={listing.slug}
              tabIndex={-1}
              aria-hidden="true"
              className="inline-flex items-center gap-2 hover:underline underline-offset-4"
            >
              Zobrazit detail
              <svg
                viewBox="0 0 20 20"
                className="size-4 transition-transform group-hover/card:translate-x-[3px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path d="M4 10h11M11 5l5 5-5 5" />
              </svg>
            </DetailLink>
            <span className="ml-auto text-xs font-normal text-muted">
              č. {listing.refCode}
            </span>
          </p>
        ) : null}
      </div>
    </article>
  );
}

export function PropertyGrid({
  items,
  priorityFirst = false,
}: {
  items: PublicListingSummary[];
  priorityFirst?: boolean;
}) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
      {items.map((l, i) => (
        <Reveal as="li" key={l.slug} index={i}>
          <PropertyCard listing={l} priority={priorityFirst && i < 3} />
        </Reveal>
      ))}
    </ul>
  );
}
