"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { addTransitionType, startTransition } from "react";
import { SORTS } from "@/lib/filters";

const VIEWS = [
  { v: "", l: "Mřížka", icon: "M4 4h5v5H4zM11 4h5v5h-5zM4 11h5v5H4zM11 11h5v5h-5z" },
  { v: "seznam", l: "Seznam", icon: "M4 5h12M4 10h12M4 15h12" },
  { v: "mapa", l: "Mapa", icon: "M10 17s-5-4.6-5-8.5a5 5 0 0 1 10 0C15 12.4 10 17 10 17zM10 10.2a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4z" },
];

/** Řazení a přepínač zobrazení. Stav je v URL, takže jde sdílet a funguje zpět. */
export function ListingControls() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === "razeni") next.delete("strana");
    const qs = next.toString();
    const url = qs ? `${pathname}?${qs}` : pathname;
    // Mřížka ↔ seznam je jen jiné rozložení týchž dat: stačí změnit adresu, server se neptá.
    const current = params.get("zobrazeni") ?? "";
    if (key === "zobrazeni" && value !== "mapa" && current !== "mapa") {
      window.history.replaceState(null, "", url);
      return;
    }
    startTransition(() => {
      addTransitionType("filter");
      router.replace(url, { scroll: false });
    });
  };

  const view = params.get("zobrazeni") ?? "";
  return (
    <div className="flex items-center gap-2 sm:gap-3">
      <label className="flex items-center gap-2 text-sm">
        <span className="sr-only sm:not-sr-only sm:text-muted">Řadit</span>
        <select value={params.get("razeni") ?? ""} onChange={(e) => update("razeni", e.target.value)} className="rk-input min-h-10 w-auto rounded-full py-2 text-sm">
          {SORTS.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <div role="group" aria-label="Zobrazení" className="flex gap-0.5 rounded-full bg-surface-muted p-1 text-sm ring-1 ring-line">
        {VIEWS.map((o) => (
          <button
            key={o.v}
            type="button"
            aria-pressed={view === o.v}
            onClick={() => update("zobrazeni", o.v)}
            className={`cursor-pointer rounded-full px-2.5 py-1.5 font-medium sm:px-3.5 transition-colors ${view === o.v ? "bg-surface text-ink shadow-card ring-1 ring-line" : "text-muted hover:text-ink"}`}
          >
            <svg viewBox="0 0 20 20" className="size-4 sm:hidden" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d={o.icon} strokeLinejoin="round" strokeLinecap="round" />
            </svg>
            <span className="max-sm:sr-only">{o.l}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
