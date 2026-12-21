import { categoryPlural, type Category } from "@/lib/labels";
import { Arrow, buttonClass } from "./button";
import { Glass } from "./glass";

const CATEGORIES: Category[] = ["flat", "house", "land", "commercial"];
const field = "rk-input rk-input-glass";

/** Hledání v hlavičce. Funguje bez JavaScriptu: odešle GET na /hledat, ten přesměruje na výpis. */
export function HeroSearch({ cities }: { cities: string[] }) {
  return (
    <form action="/hledat" method="get" role="search" aria-label="Hledat nemovitost" className="@container relative isolate rounded-3xl p-3 text-on-primary sm:p-4">
      <Glass tone="dark" lens />
      <fieldset className="mb-3 inline-flex gap-1 rounded-full bg-white/10 p-1 ring-1 ring-white/20">
        <legend className="sr-only">Typ nabídky</legend>
        {[
          { v: "prodej", l: "Koupit" },
          { v: "pronajem", l: "Pronajmout" },
        ].map((o, i) => (
          <label key={o.v} className="cursor-pointer">
            <input type="radio" name="nabidka" value={o.v} defaultChecked={i === 0} className="peer sr-only" />
            <span className="inline-block rounded-full px-5 py-2 text-sm font-semibold transition-colors peer-checked:bg-surface peer-checked:text-primary peer-focus-visible:outline-2 peer-focus-visible:outline-on-primary">
              {o.l}
            </span>
          </label>
        ))}
      </fieldset>
      <div className="grid gap-2 @md:grid-cols-2 @3xl:grid-cols-[1fr_1fr_1fr_auto]">
        <label className="text-xs font-medium max-sm:hidden">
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
        <label className="text-xs font-medium">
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
        <label className="text-xs font-medium max-sm:hidden">
          <span className="mb-1 block px-1">Cena do (Kč)</span>
          <input name="cena_do" inputMode="numeric" pattern="[0-9 ]*" placeholder="např. 8 000 000" className={field} />
        </label>
        <button type="submit" className={buttonClass("light", "self-end", true)}>
          Hledat
          <Arrow tone="on-light" />
        </button>
      </div>
    </form>
  );
}
