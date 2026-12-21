/**
 * Tvary dat, která smí opustit server směrem k veřejnosti.
 * Nikdy: ulice, číslo domu, přesné souřadnice, majitel, interní poznámky.
 */
import type { Category, OfferType } from "@/lib/labels";

export type PublicPhoto = { src: string; alt: string };

export type PublicListingSummary = {
  slug: string;
  refCode: string;
  offerType: OfferType;
  category: Category;
  subtype: string | null;
  status: "published" | "reserved";
  title: string;
  city: string;
  district: string | null;
  priceCzk: number | null;
  priceNote: string | null;
  usableArea: number | null;
  plotArea: number | null;
  publishedAt: string | null;
  isNew: boolean;
  isDiscounted: boolean;
  /** Původní vyšší cena, pokud byla nabídka zlevněna. */
  previousPriceCzk: number | null;
  photos: PublicPhoto[];
};

export type PublicBroker = {
  slug: string;
  name: string;
  position: string | null;
  phone: string | null;
  email: string;
  avatar: string | null;
};

export type PublicListingDetail = PublicListingSummary & {
  summary: string | null;
  description: string | null;
  region: string | null;
  feesCzk: number | null;
  depositCzk: number | null;
  floor: number | null;
  floorsTotal: number | null;
  ownership: string | null;
  construction: string | null;
  condition: string | null;
  energyClass: string | null;
  energyNote: string | null;
  furnished: string | null;
  petsAllowed: boolean | null;
  availableFrom: string | null;
  features: string[];
  floorplans: PublicPhoto[];
  priceHistory: { date: string; priceCzk: number }[];
  broker: PublicBroker | null;
  /** Přibližná poloha [délka, šířka] zaokrouhlená na 3 desetinná místa (cca 100 m). */
  pin: [number, number] | null;
};

export type GoneListing = {
  slug: string;
  title: string;
  offerType: OfferType;
  category: Category;
  city: string;
  status: "sold" | "rented" | "archived";
};

export type ListingSort = "newest" | "price_asc" | "price_desc" | "price_m2" | "area_desc";

/** Bod na mapě: jen přibližná (posunutá) poloha, [délka, šířka]. */
/** Bod na mapě: jen přibližná poloha a údaje, které jsou i na kartě nabídky. */
export type MapPin = {
  slug: string;
  title: string;
  price: string;
  /** Krátká cena do špendlíku, např. „8,9 mil.“ */
  short: string;
  photo: string | null;
  location: string;
  area: number | null;
  reserved: boolean;
  pin: [number, number];
};
