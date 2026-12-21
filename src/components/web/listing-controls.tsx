"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SORTS } from "@/lib/filters";

const VIEWS = [
  { v: "", l: "Mřížka" },
  { v: "seznam", l: "Seznam" },
  { v: "mapa", l: "Mapa" },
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
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const view = params.get("zobrazeni") ?? "";
  return (
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex items-center gap-2 text-sm">
        <span className="text-muted">Řadit</span>
        <select value={params.get("razeni") ?? ""} onChange={(e) => update("razeni", e.target.value)} className="rounded-xl border border-line bg-surface px-3 py-2">
          {SORTS.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <div role="group" aria-label="Zobrazení" className="flex overflow-hidden rounded-full border border-line bg-surface-muted p-1 gap-1 [&>button]:rounded-full text-sm">
        {VIEWS.map((o) => (
          <button
            key={o.v}
            type="button"
            aria-pressed={view === o.v}
            onClick={() => update("zobrazeni", o.v)}
            className={`cursor-pointer px-3 py-2 ${view === o.v ? "bg-primary text-on-primary" : "hover:bg-bg"}`}
          >
            {o.l}
          </button>
        ))}
      </div>
    </div>
  );
}
