"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { formatArea, formatPrice, pricePerM2 } from "@/lib/format";
import { conditionLabel, constructionLabel, ownershipLabel } from "@/lib/labels";
import type { PublicListingDetail } from "@/server/public/types";
import { buttonClass } from "./button";
import { useFavorites } from "./favorite-button";
import { EmptyState } from "./states";

type Row = { label: string; value: (l: PublicListingDetail) => string };

const ROWS: Row[] = [
  { label: "Cena", value: (l) => formatPrice(l.priceCzk, l.priceNote, l.offerType) },
  { label: "Cena za m²", value: (l) => pricePerM2(l.priceCzk, l.category === "land" ? l.plotArea : l.usableArea) ?? "–" },
  { label: "Lokalita", value: (l) => [l.city, l.district].filter(Boolean).join(" – ") },
  { label: "Dispozice", value: (l) => (l.category === "flat" ? (l.subtype ?? "–") : "–") },
  { label: "Užitná plocha", value: (l) => (l.usableArea ? formatArea(l.usableArea) : "–") },
  { label: "Pozemek", value: (l) => (l.plotArea ? formatArea(l.plotArea) : "–") },
  { label: "Podlaží", value: (l) => (l.floor != null ? `${l.floor}.${l.floorsTotal ? ` z ${l.floorsTotal}` : ""}` : "–") },
  { label: "Vlastnictví", value: (l) => (l.ownership ? (ownershipLabel[l.ownership] ?? l.ownership) : "–") },
  { label: "Stavba", value: (l) => (l.construction ? (constructionLabel[l.construction] ?? l.construction) : "–") },
  { label: "Stav", value: (l) => (l.condition ? (conditionLabel[l.condition] ?? l.condition) : "–") },
  { label: "Energetická třída", value: (l) => l.energyClass ?? "–" },
  { label: "Vybavení", value: (l) => l.features.join(", ") || "–" },
];

export function CompareView() {
  const params = useSearchParams();
  const favorites = useFavorites();
  const slugs = (params.get("n")?.split(",") ?? favorites).slice(0, 4);
  const key = slugs.join(",");
  const [items, setItems] = useState<PublicListingDetail[] | null>(null);

  useEffect(() => {
    if (!key) return;
    let alive = true;
    fetch(`/api/nabidky?detail=1&slugs=${encodeURIComponent(key)}`)
      .then((r) => r.json())
      .then((d: { items: PublicListingDetail[] }) => alive && setItems(d.items))
      .catch(() => alive && setItems([]));
    return () => {
      alive = false;
    };
  }, [key]);

  if (!key || (items && items.length < 2))
    return (
      <EmptyState title="Vyberte aspoň dvě nabídky" icon="compare">
        <p>Uložte si nabídky srdíčkem a v oblíbených zaškrtněte, které chcete porovnat.</p>
        <Link href="/oblibene" className={buttonClass("primary", "mt-6")}>
          Přejít na oblíbené
        </Link>
      </EmptyState>
    );
  if (!items) return <div className="card h-96 animate-pulse" aria-busy="true" aria-label="Načítám porovnání" />;

  return (
    <div className="card overflow-x-auto p-2 sm:p-4">
      <table className="w-full min-w-[40rem] border-separate border-spacing-x-2 text-sm">
        <caption className="sr-only">Porovnání nabídek</caption>
        <thead>
          <tr>
            <th scope="col" className="w-40" />
            {items.map((l) => (
              <th key={l.slug} scope="col" className="pb-4 text-left align-top font-normal">
                <div className="relative mb-3 aspect-[4/3] overflow-hidden rounded-2xl bg-sand">
                  {l.photos[0] ? <Image src={l.photos[0].src} alt="" fill sizes="240px" className="object-cover" /> : null}
                </div>
                <Link href={`/nemovitost/${l.slug}`} className="font-serif text-base leading-snug hover:text-primary hover:underline">
                  {l.title}
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => (
            <tr key={r.label}>
              <th scope="row" className="border-t border-line py-3 pr-4 text-left font-medium text-muted">
                {r.label}
              </th>
              {items.map((l) => (
                <td key={l.slug} className="border-t border-line py-3">
                  {r.value(l)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
