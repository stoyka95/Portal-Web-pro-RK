"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { PublicListingSummary } from "@/server/public/types";
import { buttonClass } from "./button";
import { PropertyCard } from "./property-card";
import { CardGridSkeleton, EmptyState } from "./states";
import { useFavorites } from "./favorite-button";

export function FavoritesView() {
  const slugs = useFavorites();
  const key = slugs.join(",");
  const [items, setItems] = useState<PublicListingSummary[] | null>(null);
  const [error, setError] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);

  useEffect(() => {
    if (!key) return;
    let alive = true;
    fetch(`/api/nabidky?slugs=${encodeURIComponent(key)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { items: PublicListingSummary[] }) => alive && setItems(d.items))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [key]);

  if (!key)
    return (
      <EmptyState title="Zatím nemáte nic uloženého" icon="heart">
        <p>Klikněte na srdíčko u nabídky a najdete ji tady. Ukládá se jen ve vašem prohlížeči, bez registrace.</p>
        <Link href="/prodej" className={buttonClass("primary", "mt-6")}>
          Prohlédnout nabídky
        </Link>
      </EmptyState>
    );
  if (error) return <EmptyState title="Oblíbené se nepodařilo načíst" icon="alert">Zkuste prosím stránku obnovit.</EmptyState>;
  if (!items) return <CardGridSkeleton count={Math.min(slugs.length, 6)} />;

  const visible = items.filter((i) => slugs.includes(i.slug));
  const gone = slugs.length - visible.length;
  const toggle = (s: string) => setPicked((p) => (p.includes(s) ? p.filter((x) => x !== s) : p.length < 4 ? [...p, s] : p));

  return (
    <>
      <div className="card mb-6 flex flex-wrap items-center justify-between gap-4 px-5 py-3 sm:px-6">
        <p className="text-sm">
          <strong>{visible.length}</strong> uložených
          {gone > 0 ? <span className="text-muted"> · {gone} už není v nabídce</span> : null}
        </p>
        <Link
          href={picked.length >= 2 ? `/porovnat?n=${picked.join(",")}` : "#"}
          aria-disabled={picked.length < 2}
          className={buttonClass("primary", picked.length < 2 ? "pointer-events-none opacity-50" : "")}
        >
          Porovnat vybrané ({picked.length}/4)
        </Link>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
        {visible.map((l) => (
          <li key={l.slug} className="relative">
            <PropertyCard listing={l} />
            <label className="absolute bottom-5 right-5 z-10 flex cursor-pointer items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-xs font-semibold shadow-card ring-1 ring-line">
              <input type="checkbox" checked={picked.includes(l.slug)} onChange={() => toggle(l.slug)} className="size-4 accent-primary" />
              Porovnat
            </label>
          </li>
        ))}
      </ul>
    </>
  );
}
