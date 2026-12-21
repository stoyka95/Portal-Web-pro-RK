import "server-only";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { savedSearches } from "@/server/db/generated/schema";
import type { AppDb } from "@/server/db/client";
import { queueEmail } from "@/server/email/outbox";
import { siteUrl } from "@/lib/env";
import { categoryPlural, isCategory, offerTypeLabel, type Category } from "@/lib/labels";
import { formatCzk } from "@/lib/format";
import { signToken, verifyToken } from "./token";

export type WatchdogFilters = {
  offerType: "sale" | "rent";
  category?: Category;
  city?: string;
  priceMax?: number;
  dispositions: string[];
};

export function describeFilters(f: WatchdogFilters): string {
  const parts = [offerTypeLabel[f.offerType], f.category ? categoryPlural[f.category].toLowerCase() : "všechny typy"];
  if (f.dispositions.length) parts.push(f.dispositions.join(", "));
  if (f.city) parts.push(f.city);
  if (f.priceMax) parts.push(`do ${formatCzk(f.priceMax)}`);
  return parts.join(" · ");
}

export const confirmPath = (id: string) => `/hlidaci-pes/potvrdit?t=${encodeURIComponent(signToken("confirm", id))}`;
export const confirmUrl = (id: string) => `${siteUrl()}${confirmPath(id)}`;
export const unsubscribeUrl = (id: string) => `${siteUrl()}/hlidaci-pes/odhlasit?t=${encodeURIComponent(signToken("unsubscribe", id))}`;

export async function createSavedSearch(db: AppDb, email: string, frequency: "instant" | "daily" | "weekly", filters: WatchdogFilters) {
  const [row] = await db
    .insert(savedSearches)
    .values({ email: email.toLowerCase(), frequency, filters })
    .returning({ id: savedSearches.id });
  if (!row) throw new Error("Hledání se nepodařilo uložit.");
  await queueEmail(
    db,
    email,
    "watchdog_confirm",
    "Potvrďte prosím hlídacího psa",
    [
      "Dobrý den,",
      "",
      `nastavili jste si hlídání nabídek: ${describeFilters(filters)}.`,
      "Aby vám začaly chodit e-maily, potvrďte prosím adresu tímto odkazem:",
      confirmUrl(row.id),
      "",
      "Pokud jste o nic nežádali, e-mail ignorujte – nic dalšího vám neposíláme.",
    ].join("\n"),
  );
  return row.id;
}

export async function confirmSavedSearch(db: AppDb, token: string | null): Promise<"ok" | "invalid"> {
  const id = verifyToken("confirm", token);
  if (!id) return "invalid";
  const res = await db
    .update(savedSearches)
    .set({ confirmedAt: new Date().toISOString(), unsubscribedAt: null })
    .where(and(eq(savedSearches.id, id), isNull(savedSearches.confirmedAt)))
    .returning({ id: savedSearches.id });
  if (res.length) return "ok";
  const [exists] = await db.select({ id: savedSearches.id }).from(savedSearches).where(eq(savedSearches.id, id));
  return exists ? "ok" : "invalid";
}

export async function unsubscribeSavedSearch(db: AppDb, token: string | null): Promise<"ok" | "invalid"> {
  const id = verifyToken("unsubscribe", token);
  if (!id) return "invalid";
  await db.update(savedSearches).set({ unsubscribedAt: new Date().toISOString() }).where(eq(savedSearches.id, id));
  return "ok";
}

/** Načte filtry z JSON uloženého v databázi (nevěří mu naslepo). */
export function parseStoredFilters(raw: unknown): WatchdogFilters | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.offerType !== "sale" && r.offerType !== "rent") return null;
  return {
    offerType: r.offerType,
    category: typeof r.category === "string" && isCategory(r.category) ? r.category : undefined,
    city: typeof r.city === "string" ? r.city : undefined,
    priceMax: typeof r.priceMax === "number" ? r.priceMax : undefined,
    dispositions: Array.isArray(r.dispositions) ? r.dispositions.filter((x): x is string => typeof x === "string") : [],
  };
}

export async function activeSearches(db: AppDb, frequency: "instant" | "daily" | "weekly") {
  return db
    .select({ id: savedSearches.id, email: savedSearches.email, filters: savedSearches.filters, createdAt: savedSearches.createdAt })
    .from(savedSearches)
    .where(and(eq(savedSearches.frequency, frequency), isNotNull(savedSearches.confirmedAt), isNull(savedSearches.unsubscribedAt)));
}
