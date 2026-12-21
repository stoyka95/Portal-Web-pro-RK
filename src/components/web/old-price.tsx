import { formatPrice } from "@/lib/format";
import type { PublicListingSummary } from "@/server/public/types";

/** Přeškrtnutá původní cena a sleva v procentech. U nezlevněné nabídky nic. */
export function OldPrice({
  listing,
  className = "",
  percent = true,
}: {
  listing: Pick<PublicListingSummary, "priceCzk" | "previousPriceCzk" | "offerType">;
  className?: string;
  percent?: boolean;
}) {
  const { priceCzk, previousPriceCzk } = listing;
  if (!priceCzk || !previousPriceCzk || previousPriceCzk <= priceCzk) return null;
  const off = Math.round((1 - priceCzk / previousPriceCzk) * 100);
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 ${className}`}>
      <s className="text-muted decoration-muted/70">
        <span className="sr-only">Původní cena </span>
        {formatPrice(previousPriceCzk, null, listing.offerType)}
      </s>
      {percent && off > 0 ? <span className="font-semibold text-accent-strong">−{off} %</span> : null}
    </span>
  );
}
