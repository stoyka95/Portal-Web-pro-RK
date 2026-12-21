import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { and, asc, desc, eq, gte, inArray, isNotNull, lte, ne, sql, type SQL } from "drizzle-orm";
import { FEATURES, type ListingFilters } from "@/lib/filters";
import { formatPrice, typo } from "@/lib/format";
import { slugify } from "@/lib/slug";
import { getDb } from "@/server/db/client";
import { appUsers, properties, propertyMedia, propertyPriceHistory } from "@/server/db/generated/schema";
import { isCategory, isOfferType, type Category, type OfferType } from "@/lib/labels";
import type {
  GoneListing,
  ListingSort,
  MapPin,
  PublicListingDetail,
  PublicListingSummary,
  PublicPhoto,
} from "./types";

/** Značka cache, kterou admin zneplatní po změně nabídky. */
export const LISTINGS_TAG = "listings";

const PUBLIC_STATUSES = ["published", "reserved"] as const;
const NEW_DAYS = 14;
const CARD_PHOTOS = 5;

/**
 * Jediný povolený výběr sloupců pro veřejnost (allow-list).
 * Ulice, číslo domu, souřadnice, majitel ani poznámky v něm nejsou a být nesmí.
 */
const summaryColumns = {
  id: properties.id,
  slug: properties.slug,
  refCode: properties.refCode,
  offerType: properties.offerType,
  category: properties.category,
  subtype: properties.subtype,
  status: properties.status,
  title: properties.title,
  city: properties.city,
  district: properties.district,
  priceCzk: properties.priceCzk,
  priceNote: properties.priceNote,
  usableArea: properties.usableArea,
  plotArea: properties.plotArea,
  publishedAt: properties.publishedAt,
};

type SummaryRow = {
  id: string;
  slug: string;
  refCode: string;
  offerType: string;
  category: string;
  subtype: string | null;
  status: string;
  title: string;
  city: string;
  district: string | null;
  priceCzk: number | null;
  priceNote: string | null;
  usableArea: number | null;
  plotArea: number | null;
  publishedAt: string | null;
};

const isPublicStatus = (s: string): s is "published" | "reserved" => s === "published" || s === "reserved";

async function photosFor(ids: string[], limit: number): Promise<Map<string, PublicPhoto[]>> {
  const map = new Map<string, PublicPhoto[]>();
  if (!ids.length) return map;
  const db = await getDb();
  const rows = await db
    .select({ propertyId: propertyMedia.propertyId, path: propertyMedia.path, alt: propertyMedia.alt })
    .from(propertyMedia)
    .where(and(inArray(propertyMedia.propertyId, ids), eq(propertyMedia.kind, "photo")))
    .orderBy(asc(propertyMedia.propertyId), desc(propertyMedia.isCover), asc(propertyMedia.position));
  for (const r of rows) {
    const list = map.get(r.propertyId) ?? [];
    if (list.length < limit) list.push({ src: r.path, alt: r.alt ?? "" });
    map.set(r.propertyId, list);
  }
  return map;
}

/** Původní (nejvyšší dřívější) cena u nabídek, jejichž cena někdy byla vyšší než dnešní. */
async function previousPrices(ids: string[]): Promise<Map<string, number>> {
  if (!ids.length) return new Map();
  const db = await getDb();
  const rows = await db
    .select({ id: propertyPriceHistory.propertyId, price: sql<number>`max(${propertyPriceHistory.priceCzk})`.mapWith(Number) })
    .from(propertyPriceHistory)
    .innerJoin(properties, eq(properties.id, propertyPriceHistory.propertyId))
    .where(
      and(
        inArray(propertyPriceHistory.propertyId, ids),
        sql`${propertyPriceHistory.priceCzk} > ${properties.priceCzk}`,
      ),
    )
    .groupBy(propertyPriceHistory.propertyId);
  return new Map(rows.map((r) => [r.id, r.price]));
}

function toSummary(row: SummaryRow, photos: PublicPhoto[], previousPrice: number | null, now: number): PublicListingSummary | null {
  if (!isOfferType(row.offerType) || !isCategory(row.category) || !isPublicStatus(row.status)) return null;
  const published = row.publishedAt ? new Date(row.publishedAt).getTime() : 0;
  return {
    slug: row.slug,
    refCode: row.refCode,
    offerType: row.offerType,
    category: row.category,
    subtype: row.subtype,
    status: row.status,
    title: typo(row.title),
    city: row.city,
    district: row.district,
    priceCzk: row.priceCzk,
    priceNote: row.priceNote,
    usableArea: row.usableArea,
    plotArea: row.plotArea,
    publishedAt: row.publishedAt,
    isNew: published > 0 && now - published < NEW_DAYS * 86_400_000,
    isDiscounted: previousPrice !== null,
    previousPriceCzk: previousPrice,
    photos,
  };
}

async function hydrate(rows: SummaryRow[], photoLimit = CARD_PHOTOS): Promise<PublicListingSummary[]> {
  const ids = rows.map((r) => r.id);
  const [photos, previous] = await Promise.all([photosFor(ids, photoLimit), previousPrices(ids)]);
  const now = Date.now();
  return rows
    .map((r) => toSummary(r, photos.get(r.id) ?? [], previous.get(r.id) ?? null, now))
    .filter((x): x is PublicListingSummary => x !== null);
}

const publicWhere = (...extra: (SQL | undefined)[]) =>
  and(inArray(properties.status, [...PUBLIC_STATUSES]), ...extra);

function orderFor(sort: ListingSort): SQL[] {
  switch (sort) {
    case "price_asc":
      return [sql`${properties.priceCzk} asc nulls last`];
    case "price_desc":
      return [sql`${properties.priceCzk} desc nulls last`];
    case "price_m2":
      return [sql`(${properties.priceCzk}::float / nullif(${properties.usableArea}, 0)) asc nulls last`];
    case "area_desc":
      return [sql`${properties.usableArea} desc nulls last`];
    default:
      return [sql`${properties.publishedAt} desc nulls last`];
  }
}

export type ListingQuery = {
  offerType: OfferType;
  category?: Category;
  filters?: Partial<ListingFilters>;
  sort?: ListingSort;
  page?: number;
  perPage?: number;
};

export type ListingPage = { items: PublicListingSummary[]; total: number; page: number; pages: number };

/** Podmínky výpisu z filtrů. Hodnoty jsou už ověřené v parseFilters (allow-list). */
function listingWhere(q: Pick<ListingQuery, "offerType" | "category" | "filters">): SQL | undefined {
  const f = q.filters ?? {};
  const conds: (SQL | undefined)[] = [
    eq(properties.offerType, q.offerType),
    q.category ? eq(properties.category, q.category) : undefined,
    f.city ? sql`lower(${properties.city}) = lower(${f.city})` : undefined,
    f.priceMin ? gte(properties.priceCzk, f.priceMin) : undefined,
    f.priceMax ? lte(properties.priceCzk, f.priceMax) : undefined,
    f.areaMin ? gte(properties.usableArea, f.areaMin) : undefined,
    f.areaMax ? lte(properties.usableArea, f.areaMax) : undefined,
    f.dispositions?.length ? inArray(properties.subtype, f.dispositions) : undefined,
    f.conditions?.length ? inArray(properties.condition, f.conditions) : undefined,
    f.constructions?.length ? inArray(properties.construction, f.constructions) : undefined,
    f.ownerships?.length ? inArray(properties.ownership, f.ownerships) : undefined,
    f.energy?.length ? inArray(properties.energyClass, f.energy) : undefined,
    f.furnished ? eq(properties.furnished, f.furnished) : undefined,
    f.pets ? eq(properties.petsAllowed, true) : undefined,
    ...(f.features ?? []).map((k) => eq(properties[FEATURES[k].column], true)),
  ];
  return publicWhere(...conds);
}

export async function listPublicListings(q: ListingQuery): Promise<ListingPage> {
  "use cache";
  cacheLife("hours");
  cacheTag(LISTINGS_TAG);
  const db = await getDb();
  const perPage = q.perPage ?? 12;
  const where = listingWhere(q);
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(properties).where(where);
  const pages = Math.max(1, Math.ceil(count / perPage));
  const page = Math.min(Math.max(1, q.page ?? 1), pages);
  const rows = await db
    .select(summaryColumns)
    .from(properties)
    .where(where)
    .orderBy(...orderFor(q.sort ?? "newest"), asc(properties.refCode))
    .limit(perPage)
    .offset((page - 1) * perPage);
  return { items: await hydrate(rows), total: count, page, pages };
}

/**
 * Body pro mapu: jen posunutá veřejná poloha (public_lat/public_lng), zaokrouhlená.
 * Klíč `pin` = [délka, šířka], přesné souřadnice se nikdy nevrací.
 */
export async function listingPins(q: Omit<ListingQuery, "sort" | "page" | "perPage">): Promise<MapPin[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(LISTINGS_TAG);
  const db = await getDb();
  const rows = await db
    .select({ ...summaryColumns, pLat: properties.publicLat, pLng: properties.publicLng })
    .from(properties)
    .where(and(listingWhere(q), isNotNull(properties.publicLat), isNotNull(properties.publicLng)))
    .limit(500);
  const items = await hydrate(rows, 1);
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  return items.map((l) => {
    const r = bySlug.get(l.slug)!;
    return {
      slug: l.slug,
      title: l.title,
      price: formatPrice(l.priceCzk, l.priceNote, l.offerType),
      photo: l.photos[0]?.src ?? null,
      short: shortPrice(l.priceCzk, l.offerType),
      location: [l.city, l.district].filter(Boolean).join(" – "),
      area: l.usableArea ?? l.plotArea,
      reserved: l.status === "reserved",
      pin: [round3(r.pLng ?? 0), round3(r.pLat ?? 0)],
    };
  });
}

function shortPrice(czk: number | null, offerType: string): string {
  if (!czk) return "Info";
  const nf = (n: number, d: number) => n.toLocaleString("cs-CZ", { maximumFractionDigits: d });
  if (czk >= 1_000_000) return `${nf(czk / 1_000_000, 1)} mil.`;
  if (czk >= 1_000) return `${nf(czk / 1_000, 0)} tis.${offerType === "rent" ? "/měs." : ""}`;
  return `${nf(czk, 0)} Kč`;
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;

export async function featuredListings(limit = 6): Promise<PublicListingSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(LISTINGS_TAG);
  const db = await getDb();
  const rows = await db
    .select(summaryColumns)
    .from(properties)
    .where(publicWhere(eq(properties.featured, true), eq(properties.status, "published")))
    .orderBy(desc(properties.publishedAt))
    .limit(limit);
  return hydrate(rows);
}

export async function newestListings(limit = 6): Promise<PublicListingSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(LISTINGS_TAG);
  const db = await getDb();
  const rows = await db
    .select(summaryColumns)
    .from(properties)
    .where(publicWhere(eq(properties.status, "published")))
    .orderBy(desc(properties.publishedAt))
    .limit(limit);
  return hydrate(rows);
}

export async function countPublicListings(): Promise<Record<OfferType, number>> {
  "use cache";
  cacheLife("hours");
  cacheTag(LISTINGS_TAG);
  const db = await getDb();
  const rows = await db
    .select({ offerType: properties.offerType, count: sql<number>`count(*)::int` })
    .from(properties)
    .where(publicWhere())
    .groupBy(properties.offerType);
  const out: Record<OfferType, number> = { sale: 0, rent: 0, auction: 0 };
  for (const r of rows) if (isOfferType(r.offerType)) out[r.offerType] = r.count;
  return out;
}

/** Počet zveřejněných nabídek podle kategorie (pro dlaždice na úvodu). */
export async function countByCategory(): Promise<Partial<Record<Category, number>>> {
  "use cache";
  cacheLife("hours");
  cacheTag(LISTINGS_TAG);
  const db = await getDb();
  const rows = await db
    .select({ category: properties.category, count: sql<number>`count(*)::int` })
    .from(properties)
    .where(publicWhere())
    .groupBy(properties.category);
  const out: Partial<Record<Category, number>> = {};
  for (const r of rows) if (isCategory(r.category)) out[r.category] = r.count;
  return out;
}

export async function publicSlugs(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(LISTINGS_TAG);
  const db = await getDb();
  const rows = await db.select({ slug: properties.slug }).from(properties).where(publicWhere());
  return rows.map((r) => r.slug);
}

const FEATURE_LABELS: [keyof typeof properties.$inferSelect, string][] = [
  ["hasBalcony", "Balkon"],
  ["hasTerrace", "Terasa"],
  ["hasLoggia", "Lodžie"],
  ["hasCellar", "Sklep"],
  ["hasGarage", "Garáž"],
  ["hasParking", "Parkování"],
  ["hasElevator", "Výtah"],
  ["hasGarden", "Zahrada"],
  ["hasPool", "Bazén"],
];

export async function getPublicListing(slug: string): Promise<PublicListingDetail | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(LISTINGS_TAG);
  const db = await getDb();
  const [row] = await db
    .select({
      ...summaryColumns,
      summary: properties.summary,
      description: properties.description,
      region: properties.region,
      feesCzk: properties.feesCzk,
      depositCzk: properties.depositCzk,
      floor: properties.floor,
      floorsTotal: properties.floorsTotal,
      ownership: properties.ownership,
      construction: properties.construction,
      condition: properties.condition,
      energyClass: properties.energyClass,
      energyNote: properties.energyNote,
      furnished: properties.furnished,
      petsAllowed: properties.petsAllowed,
      availableFrom: properties.availableFrom,
      hasBalcony: properties.hasBalcony,
      hasTerrace: properties.hasTerrace,
      hasLoggia: properties.hasLoggia,
      hasCellar: properties.hasCellar,
      hasGarage: properties.hasGarage,
      hasParking: properties.hasParking,
      hasElevator: properties.hasElevator,
      hasGarden: properties.hasGarden,
      hasPool: properties.hasPool,
      brokerFirst: appUsers.firstName,
      brokerLast: appUsers.lastName,
      brokerPosition: appUsers.position,
      brokerPhone: appUsers.phone,
      brokerEmail: appUsers.email,
      brokerAvatar: appUsers.avatarPath,
      publicLat: properties.publicLat,
      publicLng: properties.publicLng,
    })
    .from(properties)
    .leftJoin(appUsers, eq(appUsers.id, properties.brokerId))
    .where(publicWhere(eq(properties.slug, slug)))
    .limit(1);
  if (!row) return null;

  const [summary] = await hydrate([row], 100);
  if (!summary) return null;

  const media = await db
    .select({ path: propertyMedia.path, alt: propertyMedia.alt })
    .from(propertyMedia)
    .where(and(eq(propertyMedia.propertyId, row.id), eq(propertyMedia.kind, "floorplan")))
    .orderBy(asc(propertyMedia.position));
  const history = await db
    .select({ date: propertyPriceHistory.changedAt, priceCzk: propertyPriceHistory.priceCzk })
    .from(propertyPriceHistory)
    .where(eq(propertyPriceHistory.propertyId, row.id))
    .orderBy(asc(propertyPriceHistory.changedAt));

  const features = FEATURE_LABELS.filter(([key]) => row[key as keyof typeof row] === true).map(([, label]) => label);

  return {
    ...summary,
    summary: row.summary,
    description: row.description,
    region: row.region,
    feesCzk: row.feesCzk,
    depositCzk: row.depositCzk,
    floor: row.floor,
    floorsTotal: row.floorsTotal,
    ownership: row.ownership,
    construction: row.construction,
    condition: row.condition,
    energyClass: row.energyClass,
    energyNote: row.energyNote,
    furnished: row.furnished,
    petsAllowed: row.petsAllowed,
    availableFrom: row.availableFrom,
    features,
    floorplans: media.map((m) => ({ src: m.path, alt: m.alt ?? "Půdorys" })),
    priceHistory: history.map((h) => ({ date: h.date, priceCzk: h.priceCzk })),
    broker: row.brokerEmail
      ? {
          slug: slugify(`${row.brokerFirst ?? ""} ${row.brokerLast ?? ""}`),
          name: `${row.brokerFirst ?? ""} ${row.brokerLast ?? ""}`.trim(),
          position: row.brokerPosition,
          phone: row.brokerPhone,
          email: row.brokerEmail,
          avatar: row.brokerAvatar,
        }
      : null,
    pin: row.publicLat != null && row.publicLng != null ? [round3(row.publicLng), round3(row.publicLat)] : null,
  };
}

/** Prodaná, pronajatá nebo archivovaná nabídka – pro odpověď 410. */
export async function getGoneListing(slug: string): Promise<GoneListing | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(LISTINGS_TAG);
  const db = await getDb();
  const [row] = await db
    .select({
      slug: properties.slug,
      title: properties.title,
      offerType: properties.offerType,
      category: properties.category,
      city: properties.city,
      status: properties.status,
    })
    .from(properties)
    .where(and(eq(properties.slug, slug), inArray(properties.status, ["sold", "rented", "archived"])))
    .limit(1);
  if (!row || !isOfferType(row.offerType) || !isCategory(row.category)) return null;
  const status = row.status === "sold" || row.status === "rented" ? row.status : "archived";
  return { ...row, offerType: row.offerType, category: row.category, status };
}

export async function similarListings(
  ref: { slug: string; offerType: OfferType; category: Category; city: string },
  limit = 3,
): Promise<PublicListingSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(LISTINGS_TAG);
  const db = await getDb();
  const rows = await db
    .select(summaryColumns)
    .from(properties)
    .where(
      publicWhere(
        eq(properties.offerType, ref.offerType),
        eq(properties.category, ref.category),
        ne(properties.slug, ref.slug),
      ),
    )
    .orderBy(sql`(${properties.city} = ${ref.city}) desc`, desc(properties.publishedAt))
    .limit(limit);
  return hydrate(rows);
}

export async function publicCities(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(LISTINGS_TAG);
  const db = await getDb();
  const rows = await db
    .selectDistinct({ city: properties.city })
    .from(properties)
    .where(publicWhere())
    .orderBy(asc(properties.city));
  return rows.map((r) => r.city);
}

/** Karty pro oblíbené a porovnání (pořadí podle zadaných slugů). */
export async function listingsBySlugs(slugs: string[]): Promise<PublicListingSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(LISTINGS_TAG);
  if (!slugs.length) return [];
  const db = await getDb();
  const rows = await db.select(summaryColumns).from(properties).where(publicWhere(inArray(properties.slug, slugs)));
  const items = await hydrate(rows);
  return slugs.map((s) => items.find((i) => i.slug === s)).filter((i): i is PublicListingSummary => Boolean(i));
}

/** Zveřejněné nabídky jednoho makléře. */
export async function listingsByBroker(brokerId: string, limit = 12): Promise<PublicListingSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(LISTINGS_TAG);
  const db = await getDb();
  const rows = await db
    .select(summaryColumns)
    .from(properties)
    .where(publicWhere(eq(properties.brokerId, brokerId)))
    .orderBy(desc(properties.publishedAt))
    .limit(limit);
  return hydrate(rows);
}

/** Kombinace typ nabídky × kategorie × město, které mají aspoň jednu nabídku (vstupní stránky). */
export async function cityCombos(): Promise<{ offerType: OfferType; category: Category; city: string; count: number }[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(LISTINGS_TAG);
  const db = await getDb();
  const rows = await db
    .select({ offerType: properties.offerType, category: properties.category, city: properties.city, count: sql<number>`count(*)::int` })
    .from(properties)
    .where(publicWhere())
    .groupBy(properties.offerType, properties.category, properties.city);
  return rows.flatMap((r) => (isOfferType(r.offerType) && isCategory(r.category) ? [{ offerType: r.offerType, category: r.category, city: r.city, count: r.count }] : []));
}
