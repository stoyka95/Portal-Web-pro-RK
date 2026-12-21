import Link from "next/link";
import { categoryPlural, categorySlug, offerTypeLabel } from "@/lib/labels";
import { similarListings } from "@/server/public/listings";
import type { GoneListing } from "@/server/public/types";
import { buttonClass } from "./button";
import { Container } from "./container";
import { PropertyGrid } from "./property-card";

const base = (offerType: string) => (offerType === "rent" ? "/pronajem" : "/prodej");

/** Prodaná / pronajatá nabídka: krátké oznámení a podobné nabídky (odpověď 410). */
export async function GoneListingView({ l }: { l: GoneListing }) {
  const similar = await similarListings(l, 3);
  const verb = l.status === "rented" ? "pronajata" : l.status === "sold" ? "prodána" : "stažena z nabídky";
  return (
    <Container className="py-14">
      <p className="text-sm font-semibold uppercase tracking-wider text-accent-strong">Nabídka skončila</p>
      <h1 className="mt-2 text-4xl">{l.title}</h1>
      <p className="mt-3 max-w-prose text-muted">Tato nemovitost už byla {verb}. Podívejte se na podobné nabídky, nebo si nastavte hlídacího psa.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href={`${base(l.offerType)}/${categorySlug[l.category]}`} className={buttonClass("primary")}>
          {categoryPlural[l.category]} – {offerTypeLabel[l.offerType].toLowerCase()}
        </Link>
        <Link href="/hlidaci-pes" className={buttonClass("secondary")}>
          Nastavit hlídacího psa
        </Link>
      </div>
      {similar.length ? (
        <section aria-labelledby="podobne" className="mt-16">
          <h2 id="podobne" className="mb-6 text-3xl">
            Podobné nabídky
          </h2>
          <PropertyGrid items={similar} />
        </section>
      ) : null}
    </Container>
  );
}

