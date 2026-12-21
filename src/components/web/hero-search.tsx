import { categoryPlural, type Category } from "@/lib/labels";

const CATEGORIES: Category[] = ["flat", "house", "land", "commercial"];
const field = "w-full rounded-md border border-line bg-surface px-3 py-3 text-sm";

/** Hledání v hlavičce. Funguje bez JavaScriptu: odešle GET na /hledat, ten přesměruje na výpis. */
export function HeroSearch({ cities }: { cities: string[] }) {
  return (
    <form action="/hledat" method="get" role="search" aria-label="Hledat nemovitost" className="rounded-lg bg-surface p-4 shadow-card sm:p-5">
      <fieldset className="mb-4 flex gap-2">
        <legend className="sr-only">Typ nabídky</legend>
        {[
          { v: "prodej", l: "Koupit" },
          { v: "pronajem", l: "Pronajmout" },
        ].map((o, i) => (
          <label key={o.v} className="cursor-pointer">
            <input type="radio" name="nabidka" value={o.v} defaultChecked={i === 0} className="peer sr-only" />
            <span className="inline-block rounded-md border border-line px-4 py-2 text-sm font-semibold peer-checked:border-primary peer-checked:bg-primary peer-checked:text-on-primary peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
              {o.l}
            </span>
          </label>
        ))}
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]">
        <label className="text-sm">
          <span className="mb-1 block font-medium">Typ</span>
          <select name="typ" className={field} defaultValue="">
            <option value="">Vše</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {categoryPlural[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">Město</span>
          <select name="mesto" className={field} defaultValue="">
            <option value="">Kdekoli</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">Cena do (Kč)</span>
          <input name="cena_do" inputMode="numeric" pattern="[0-9 ]*" placeholder="např. 8 000 000" className={field} />
        </label>
        <button type="submit" className="self-end rounded-md bg-primary px-6 py-3 text-sm font-semibold text-on-primary hover:bg-primary-hover">
          Hledat
        </button>
      </div>
    </form>
  );
}
