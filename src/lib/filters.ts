/**
 * Filtry výpisu žijí v URL (české názvy parametrů), jdou sdílet a funguje tlačítko zpět.
 * Stejný model používá server (dotaz) i klient (panel filtrů).
 */
import type { ListingSort } from "@/server/public/types";

export const DISPOSITIONS = ["1+kk", "1+1", "2+kk", "2+1", "3+kk", "3+1", "4+kk", "4+1", "5+kk", "5+1"] as const;
export const CONDITIONS = ["new", "very_good", "good", "after_reconstruction", "before_reconstruction", "project"] as const;
export const CONSTRUCTIONS = ["brick", "panel", "wood", "stone", "mixed", "other"] as const;
export const OWNERSHIPS = ["personal", "cooperative", "municipal"] as const;
export const ENERGY = ["A", "B", "C", "D", "E", "F", "G"] as const;
export const FURNISHED = ["yes", "partly", "no"] as const;

/** Příslušenství: parametr v URL → sloupec v databázi. */
export const FEATURES = {
  balkon: { column: "hasBalcony", label: "Balkon" },
  terasa: { column: "hasTerrace", label: "Terasa" },
  lodzie: { column: "hasLoggia", label: "Lodžie" },
  sklep: { column: "hasCellar", label: "Sklep" },
  garaz: { column: "hasGarage", label: "Garáž" },
  parkovani: { column: "hasParking", label: "Parkování" },
  vytah: { column: "hasElevator", label: "Výtah" },
  zahrada: { column: "hasGarden", label: "Zahrada" },
} as const;
export type FeatureKey = keyof typeof FEATURES;

export const SORTS: { key: string; sort: ListingSort; label: string }[] = [
  { key: "", sort: "newest", label: "Nejnovější" },
  { key: "cena", sort: "price_asc", label: "Cena od nejnižší" },
  { key: "cena-desc", sort: "price_desc", label: "Cena od nejvyšší" },
  { key: "cena-m2", sort: "price_m2", label: "Cena za m²" },
  { key: "plocha", sort: "area_desc", label: "Plocha od největší" },
];

export type ListingFilters = {
  dispositions: string[];
  city?: string;
  priceMin?: number;
  priceMax?: number;
  areaMin?: number;
  areaMax?: number;
  conditions: string[];
  constructions: string[];
  ownerships: string[];
  energy: string[];
  furnished?: string;
  features: FeatureKey[];
  pets?: boolean;
};

export type View = "mrizka" | "seznam" | "mapa";

type Params = Record<string, string | string[] | undefined> | URLSearchParams;

const get = (p: Params, key: string): string | undefined => {
  if (p instanceof URLSearchParams) return p.get(key) ?? undefined;
  const v = p[key];
  return Array.isArray(v) ? v[0] : v;
};
const list = <T extends string>(p: Params, key: string, allowed: readonly T[]): T[] =>
  (get(p, key) ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s): s is T => (allowed as readonly string[]).includes(s));
const num = (p: Params, key: string): number | undefined => {
  const n = Number.parseInt((get(p, key) ?? "").replace(/\D/g, ""), 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

export function parseFilters(p: Params): ListingFilters {
  const furnished = get(p, "vybaveni");
  const city = get(p, "mesto")?.trim().slice(0, 60);
  return {
    dispositions: list(p, "dispozice", DISPOSITIONS),
    city: city || undefined,
    priceMin: num(p, "cena_od"),
    priceMax: num(p, "cena_do"),
    areaMin: num(p, "plocha_od"),
    areaMax: num(p, "plocha_do"),
    conditions: list(p, "stav", CONDITIONS),
    constructions: list(p, "konstrukce", CONSTRUCTIONS),
    ownerships: list(p, "vlastnictvi", OWNERSHIPS),
    energy: list(p, "energie", ENERGY),
    furnished: furnished && (FURNISHED as readonly string[]).includes(furnished) ? furnished : undefined,
    features: list(p, "prislusenstvi", Object.keys(FEATURES) as FeatureKey[]),
    pets: get(p, "zvirata") === "ano" ? true : undefined,
  };
}

export function parseSort(p: Params): ListingSort {
  const key = get(p, "razeni") ?? "";
  return SORTS.find((s) => s.key === key)?.sort ?? "newest";
}

export function parseView(p: Params): View {
  const v = get(p, "zobrazeni");
  return v === "seznam" || v === "mapa" ? v : "mrizka";
}

export function parsePage(p: Params): number {
  return num(p, "strana") ?? 1;
}

/** Počet aktivních filtrů (bez řazení a zobrazení). */
export function activeFilterCount(f: ListingFilters): number {
  return (
    (f.dispositions.length ? 1 : 0) +
    (f.city ? 1 : 0) +
    (f.priceMin || f.priceMax ? 1 : 0) +
    (f.areaMin || f.areaMax ? 1 : 0) +
    (f.conditions.length ? 1 : 0) +
    (f.constructions.length ? 1 : 0) +
    (f.ownerships.length ? 1 : 0) +
    (f.energy.length ? 1 : 0) +
    (f.furnished ? 1 : 0) +
    f.features.length +
    (f.pets ? 1 : 0)
  );
}

/** Jen město (a nic dalšího) → indexovatelná vstupní stránka. */
export function onlyCity(f: ListingFilters): boolean {
  return activeFilterCount(f) === (f.city ? 1 : 0);
}

export const citySlug = (city: string) =>
  city
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
