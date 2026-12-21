import { categoryPlural, type Category } from "@/lib/labels";

const CATEGORIES: Category[] = ["flat", "house", "land", "commercial"];
const field = "w-full rounded-xl border border-line bg-surface-muted px-3 py-3 text-sm";

/** Hledání v hlavičce. Funguje bez JavaScriptu: odešle GET na /hledat, ten přesměruje na výpis. */
export function HeroSearch({ cities }: { cities: string[] }) {
  return (
    <form action="/hledat" method="get" role="search" aria-label="Hledat nemovitost" className="rounded-3xl bg-surface p-3 text-ink shadow-card-hover sm:p-4">
      <fieldset className="mb-3 inline-flex gap-1 rounded-full bg-surface-muted p-1 ring-1 ring-line">
        <legend className="sr-only">Typ nabídky</legend>
        {[
          { v: "prodej", l: "Koupit" },
          { v: "pronajem", l: "Pronajmout" },
        ].map((o, i) => (
          <label key={o.v} className="cursor-pointer">
            <input type="radio" name="nabidka" value={o.v} defaultChecked={i === 0} className="peer sr-only" />
            <span className="inline-block rounded-full px-5 py-2 text-sm font-semibold text-muted transition-colors peer-checked:bg-primary peer-checked:text-on-primary peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
              {o.l}
            </span>
          </label>
        ))}
      </fieldset>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]">
        <label className="text-xs font-medium text-muted">
          <span className="mb-1 block px-1">Typ</span>
          <select name="typ" className={field} defaultValue="">
            <option value="">Vše</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {categoryPlural[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-muted">
          <span className="mb-1 block px-1">Město</span>
          <select name="mesto" className={field} defaultValue="">
            <option value="">Kdekoli</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-muted">
          <span className="mb-1 block px-1">Cena do (Kč)</span>
          <input name="cena_do" inputMode="numeric" pattern="[0-9 ]*" placeholder="např. 8 000 000" className={field} />
        </label>
        <button type="submit" className="shimmer self-end rounded-full bg-primary px-7 py-3 text-sm font-semibold text-on-primary hover:bg-primary-hover">
          Hledat
        </button>
      </div>
    </form>
  );
}
