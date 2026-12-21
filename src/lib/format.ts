const czk = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 });
const date = new Intl.DateTimeFormat("cs-CZ", { day: "numeric", month: "numeric", year: "numeric", timeZone: "Europe/Prague" });

/** 7 450 000 Kč */
export const formatCzk = (n: number) => `${czk.format(n)}\u00a0Kč`;

export function formatPrice(price: number | null, note: string | null, offerType: string): string {
  if (price == null) return note ?? "Cena na dotaz";
  return offerType === "rent" ? `${formatCzk(price)}/měsíc` : formatCzk(price);
}

export function pricePerM2(price: number | null, area: number | null): string | null {
  if (price == null || !area) return null;
  return `${formatCzk(Math.round(price / area))}/m²`;
}

export const formatArea = (m2: number) => `${czk.format(m2)}\u00a0m²`;

export const formatDate = (iso: string) => date.format(new Date(iso));

/** České skloňování: plural(5, "fotka", "fotky", "fotek") → "fotek" */
export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  if (n >= 2 && n <= 4) return few;
  return many;
}

/**
 * Česká typografie v krátkých textech (názvy nabídek): číslo se nezalomí od jednotky
 * a jednopísmenná předložka nezůstane na konci řádku. Používá nezlomitelnou mezeru.
 */
export function typo(text: string): string {
  return text
    .replace(/(\d) (m²|m2|Kč|ha|km|min|%)/g, "$1\u00a0$2")
    .replace(/(^|[\s(])([kKsSvVzZoOuUiIaA]) /g, "$1$2\u00a0");
}
