import type { ListingFilters } from "@/lib/filters";
import type { Category, OfferType } from "@/lib/labels";
import { ButtonLink } from "./button";
import { Card, Eyebrow } from "./container";

/** Výzva k nastavení hlídacího psa s předvyplněným hledáním z výpisu. */
export function WatchdogInline({
  offerType,
  category,
  filters,
}: {
  offerType: OfferType;
  category?: Category;
  filters: Partial<ListingFilters>;
}) {
  const q = new URLSearchParams({ nabidka: offerType === "rent" ? "pronajem" : "prodej" });
  if (category) q.set("typ", category);
  if (filters.city) q.set("mesto", filters.city);
  if (filters.priceMax) q.set("cena_do", String(filters.priceMax));
  if (filters.dispositions?.length) q.set("dispozice", filters.dispositions.join(","));
  return (
    <Card tone="sage" as="section" id="hlidaci-pes" aria-labelledby="hlidaci-pes-nadpis" className="mt-10 flex flex-wrap items-center justify-between gap-6 p-6 sm:p-10">
      <div className="max-w-xl">
        <Eyebrow>Hlídací pes</Eyebrow>
        <h2 id="hlidaci-pes-nadpis" className="text-2xl sm:text-3xl">
          Nová nabídka vám přijde e-mailem dřív, než ji uvidí ostatní
        </h2>
        <p className="mt-2 text-sm text-muted">Hledání uložíme s těmito filtry. Odhlásit se můžete jedním klikem v každém e-mailu.</p>
      </div>
      <ButtonLink href={`/hlidaci-pes?${q.toString()}`}>Nastavit hlídacího psa</ButtonLink>
    </Card>
  );
}
