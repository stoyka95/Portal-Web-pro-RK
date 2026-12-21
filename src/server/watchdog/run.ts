import "server-only";
import { and, gte, inArray } from "drizzle-orm";
import { properties } from "@/server/db/generated/schema";
import type { AppDb } from "@/server/db/client";
import { queueEmail } from "@/server/email/outbox";
import { siteUrl } from "@/lib/env";
import { formatPrice } from "@/lib/format";
import { activeSearches, describeFilters, parseStoredFilters, unsubscribeUrl, type WatchdogFilters } from "./service";

type Candidate = { slug: string; title: string; offerType: string; category: string; subtype: string | null; city: string; priceCzk: number | null; priceNote: string | null };

export function matches(f: WatchdogFilters, l: Candidate): boolean {
  if (l.offerType !== f.offerType) return false;
  if (f.category && l.category !== f.category) return false;
  if (f.city && l.city.toLowerCase() !== f.city.toLowerCase()) return false;
  if (f.priceMax && (l.priceCzk == null || l.priceCzk > f.priceMax)) return false;
  if (f.dispositions.length && (l.category !== "flat" || !l.subtype || !f.dispositions.includes(l.subtype))) return false;
  return true;
}

const WINDOW: Record<"instant" | "daily" | "weekly", number> = { instant: 60 * 60_000, daily: 24 * 60 * 60_000, weekly: 7 * 24 * 60 * 60_000 };

/**
 * Projde potvrzená hledání dané frekvence a do fronty zapíše e-mail s nabídkami zveřejněnými
 * v posledním okně. Spouští ho cron (`/api/cron/hlidaci-pes`). Vrací počet zařazených e-mailů.
 */
export async function runWatchdog(db: AppDb, frequency: "instant" | "daily" | "weekly", now = new Date()): Promise<number> {
  const since = new Date(now.getTime() - WINDOW[frequency]).toISOString();
  const fresh: Candidate[] = await db
    .select({
      slug: properties.slug,
      title: properties.title,
      offerType: properties.offerType,
      category: properties.category,
      subtype: properties.subtype,
      city: properties.city,
      priceCzk: properties.priceCzk,
      priceNote: properties.priceNote,
    })
    .from(properties)
    .where(and(inArray(properties.status, ["published", "reserved"]), gte(properties.publishedAt, since)));
  if (!fresh.length) return 0;
  let queued = 0;
  for (const s of await activeSearches(db, frequency)) {
    const f = parseStoredFilters(s.filters);
    if (!f) continue;
    const hits = fresh.filter((l) => matches(f, l));
    if (!hits.length) continue;
    const lines = hits.map((l) => `• ${l.title} – ${formatPrice(l.priceCzk, l.priceNote, l.offerType === "rent" ? "rent" : "sale")}\n  ${siteUrl()}/nemovitost/${l.slug}`);
    await queueEmail(
      db,
      s.email,
      "watchdog_digest",
      `${hits.length} ${hits.length === 1 ? "nová nabídka" : hits.length < 5 ? "nové nabídky" : "nových nabídek"}: ${describeFilters(f)}`,
      `Dobrý den,\n\nmáme nové nabídky podle vašeho hledání (${describeFilters(f)}):\n\n${lines.join("\n\n")}\n\nOdhlásit hlídacího psa: ${unsubscribeUrl(s.id)}`,
    );
    queued++;
  }
  return queued;
}
