import { NextResponse, type NextRequest } from "next/server";
import { categorySlug, isCategory } from "@/lib/labels";
import { citySlug } from "@/lib/filters";

/** Převede formulář z hlavičky na adresu výpisu: /prodej/byty?mesto=Brno&cena_do=8000000 */
export function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const base = q.get("nabidka") === "pronajem" ? "/pronajem" : "/prodej";
  const typ = q.get("typ") ?? "";
  const city = q.get("mesto")?.trim();
  // Typ + město má vlastní indexovatelnou vstupní stránku.
  const path = isCategory(typ) ? `${base}/${categorySlug[typ]}${city ? `/${citySlug(city)}` : ""}` : base;
  const target = new URL(path, request.nextUrl.origin);
  if (city && !isCategory(typ)) target.searchParams.set("mesto", city);
  const max = (q.get("cena_do") ?? "").replace(/\D/g, "");
  if (max) target.searchParams.set("cena_do", max);
  return NextResponse.redirect(target, 303);
}
