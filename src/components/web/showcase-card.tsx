import Image from "next/image";
import { formatPrice } from "@/lib/format";
import type { PublicListingSummary } from "@/server/public/types";
import { PhotoMorph } from "@/components/motion/photo-morph";
import { DetailLink } from "./detail-link";
import { OldPrice } from "./old-price";
import { listingFacts } from "./property-card";

/** Velká karta nabídky do karuselu: celá plocha je fotka a odkaz na detail. */
export function ShowcaseCard({ listing }: { listing: PublicListingSummary }) {
  const photo = listing.photos[0];
  const location = [listing.city, listing.district].filter(Boolean).join(" – ");
  return (
    <article className="group relative isolate flex aspect-[3/4] flex-col justify-end overflow-hidden rounded-card bg-primary-deep text-on-primary">
      <PhotoMorph slug={listing.slug}>
        <div className="absolute inset-0 -z-20 overflow-hidden">
          {photo ? (
            <Image src={photo.src} alt="" fill sizes="(min-width: 640px) 26rem, 82vw" draggable={false} className="showcase-photo object-cover" />
          ) : null}
        </div>
      </PhotoMorph>
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-primary-deep/95 via-primary-deep/25 via-55% to-transparent" />
      <div className="p-6 sm:p-7">
        <p className="text-sm opacity-90">{location}</p>
        <h3 className="mt-1 text-2xl leading-tight">
          <DetailLink slug={listing.slug} draggable={false} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-card focus-visible:after:outline-4 focus-visible:after:-outline-offset-8 focus-visible:after:outline-on-primary">
            {listing.title}
          </DetailLink>
        </h3>
        <p className="mt-3 text-sm opacity-90">{listingFacts(listing).join(" · ")}</p>
        <div className="mt-4 border-t border-on-primary/25 pt-4">
          <OldPrice listing={listing} light className="text-sm" />
          <p className="font-serif text-2xl">{formatPrice(listing.priceCzk, listing.priceNote, listing.offerType)}</p>
        </div>
      </div>
    </article>
  );
}
