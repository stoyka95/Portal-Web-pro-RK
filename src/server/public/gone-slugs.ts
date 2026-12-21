import { inArray } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { properties } from "@/server/db/generated/schema";

const TTL_MS = 60_000;
type SlugState = "public" | "gone";
let cache: { at: number; map: Map<string, SlugState> } | null = null;

/**
 * Stav slugů nabídek pro proxy: veřejná, skončená (410), jinak neexistuje (404).
 * Krátká cache v paměti procesu, aby se databáze neptala u každého požadavku.
 */
export async function slugStates(): Promise<Map<string, SlugState>> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.map;
  const db = await getDb();
  const rows = await db
    .select({ slug: properties.slug, status: properties.status })
    .from(properties)
    .where(inArray(properties.status, ["published", "reserved", "sold", "rented", "archived"]));
  const map = new Map<string, SlugState>();
  for (const r of rows) map.set(r.slug, r.status === "published" || r.status === "reserved" ? "public" : "gone");
  cache = { at: Date.now(), map };
  return map;
}

export function forgetSlugStates() {
  cache = null;
}
