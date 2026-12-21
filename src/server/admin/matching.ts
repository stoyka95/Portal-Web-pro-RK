import { and, desc, eq, gte, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import type { AppDb } from "@/server/db/client";
import { activities, contacts, demands, emailOutbox, properties } from "@/server/db/generated/schema";
import { contactReadWhere } from "@/server/auth/permissions";
import { NotFoundError, type SessionUser } from "@/server/auth/types";
import { queueEmail } from "@/server/email/outbox";
import { writeAudit } from "@/server/audit";
import { siteUrl } from "@/lib/env";
import { formatCzk } from "@/lib/format";

export type Criterion = { key: "offer" | "category" | "disposition" | "city" | "price" | "area"; label: string; ok: boolean; detail: string };

type DemandLike = { offerType: string; categories: string[]; subtypes: string[]; cities: string[]; priceMaxCzk: number | null; areaMin: number | null };
type PropertyLike = { offerType: string; category: string; subtype: string | null; city: string; priceCzk: number | null; usableArea: number | null; plotArea: number | null };

const clean = (a: string[]) => a.filter((x) => x && x.trim());
const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** Porovná požadavek s nabídkou: u každého kritéria, zda sedí a proč. Nezadané kritérium sedí vždy. */
export function compareDemand(d: DemandLike, p: PropertyLike): Criterion[] {
  const cats = clean(d.categories);
  const subs = clean(d.subtypes);
  const cities = clean(d.cities);
  const area = p.category === "land" ? p.plotArea : p.usableArea;
  return [
    { key: "offer", label: "Typ nabídky", ok: d.offerType === p.offerType, detail: d.offerType === "rent" ? "pronájem" : "prodej" },
    { key: "category", label: "Kategorie", ok: !cats.length || cats.includes(p.category), detail: cats.length ? cats.join(", ") : "neuvedeno" },
    { key: "disposition", label: "Dispozice", ok: !subs.length || (p.subtype !== null && subs.includes(p.subtype)), detail: subs.length ? `${subs.join(", ")} (nabídka ${p.subtype ?? "—"})` : "neuvedeno" },
    { key: "city", label: "Město", ok: !cities.length || cities.some((c) => norm(c) === norm(p.city)), detail: cities.length ? `${cities.join(", ")} (nabídka ${p.city})` : "neuvedeno" },
    { key: "price", label: "Cena", ok: d.priceMaxCzk === null || (p.priceCzk !== null && p.priceCzk <= d.priceMaxCzk), detail: d.priceMaxCzk === null ? "neuvedeno" : `do ${formatCzk(d.priceMaxCzk)} (nabídka ${p.priceCzk === null ? "dohodou" : formatCzk(p.priceCzk)})` },
    { key: "area", label: "Plocha", ok: d.areaMin === null || (area !== null && area >= d.areaMin), detail: d.areaMin === null ? "neuvedeno" : `od ${d.areaMin} m² (nabídka ${area ?? "—"} m²)` },
  ];
}

/** Shoda = sedí typ i kategorie (bez toho nemá smysl) a nejvýš jedno další kritérium nesedí. */
export const isMatch = (c: Criterion[]) => c[0]!.ok && c[1]!.ok && c.filter((x) => !x.ok).length <= 1;
export const score = (c: Criterion[]) => c.filter((x) => x.ok).length;

const propertyCols = {
  id: properties.id, refCode: properties.refCode, title: properties.title, slug: properties.slug, status: properties.status,
  offerType: properties.offerType, category: properties.category, subtype: properties.subtype, city: properties.city,
  priceCzk: properties.priceCzk, usableArea: properties.usableArea, plotArea: properties.plotArea, publishedAt: properties.publishedAt,
};

/** Aktivní požadavky (jen u kontaktů, které uživatel smí vidět) porovnané s nabídkou. */
export async function matchesForProperty(db: AppDb, user: SessionUser, propertyId: string) {
  const [p] = await db.select(propertyCols).from(properties).where(eq(properties.id, propertyId)).limit(1);
  if (!p) throw new NotFoundError("Nabídka neexistuje.");
  const rows = await db
    .select({
      d: demands,
      firstName: contacts.firstName, lastName: contacts.lastName, companyName: contacts.companyName,
      email: contacts.email, marketingConsentAt: contacts.marketingConsentAt,
    })
    .from(demands)
    .innerJoin(contacts, eq(contacts.id, demands.contactId))
    .where(and(eq(demands.status, "active"), eq(demands.offerType, p.offerType), isNull(contacts.anonymizedAt), contactReadWhere(user)))
    .limit(2000);
  const sent = new Set((await db.select({ t: emailOutbox.template }).from(emailOutbox).where(sql`${emailOutbox.template} like ${`match:${propertyId}:%`}`)).map((r) => r.t.split(":")[2]));
  const list = rows
    .map((r) => {
      const criteria = compareDemand(r.d, p);
      return {
        demandId: r.d.id, contactId: r.d.contactId, note: r.d.note,
        name: r.companyName ?? ([r.firstName, r.lastName].filter(Boolean).join(" ") || "Bez jména"),
        canContact: Boolean(r.email && r.marketingConsentAt),
        alreadySent: sent.has(r.d.contactId),
        criteria, score: score(criteria),
      };
    })
    .filter((m) => isMatch(m.criteria))
    .sort((a, b) => b.score - a.score);
  return { property: p, matches: list };
}
export type PropertyMatch = Awaited<ReturnType<typeof matchesForProperty>>["matches"][number];

/** Nově zveřejněné nabídky s počtem shod – „upozornění při nové nabídce“. */
export async function newListingsWithMatches(db: AppDb, user: SessionUser, days = 14) {
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const props = await db.select(propertyCols).from(properties)
    .where(and(inArray(properties.status, ["published", "reserved"]), isNotNull(properties.publishedAt), gte(properties.publishedAt, since)))
    .orderBy(desc(properties.publishedAt)).limit(30);
  if (!props.length) return [];
  const ds = await db.select({ d: demands }).from(demands).innerJoin(contacts, eq(contacts.id, demands.contactId))
    .where(and(eq(demands.status, "active"), isNull(contacts.anonymizedAt), contactReadWhere(user)));
  return props.map((p) => ({ ...p, matches: ds.filter(({ d }) => isMatch(compareDemand(d, p))).length }));
}

export const outreachSchema = z.object({
  propertyId: z.uuid(),
  contactIds: z.array(z.uuid()).min(1, "Vyberte aspoň jednoho zájemce.").max(200),
  confirmed: z.literal(true, { error: "Oslovení je potřeba potvrdit." }),
});

/**
 * Hromadné oslovení: jen kontakty se souhlasem s marketingem, e-mailem a shodou;
 * každý kontakt dostane k jedné nabídce nejvýš jeden e-mail. Jen do fronty.
 */
export async function sendOutreach(db: AppDb, user: SessionUser, input: z.infer<typeof outreachSchema>) {
  const { property: p, matches } = await matchesForProperty(db, user, input.propertyId);
  if (p.status !== "published" && p.status !== "reserved") throw new NotFoundError("Oslovit lze jen se zveřejněnou nabídkou.");
  const allowed = new Map(matches.filter((m) => m.canContact && !m.alreadySent).map((m) => [m.contactId, m]));
  const targets = [...new Set(input.contactIds)].filter((id) => allowed.has(id));
  const emails = targets.length
    ? await db.select({ id: contacts.id, email: contacts.email, firstName: contacts.firstName }).from(contacts).where(inArray(contacts.id, targets))
    : [];
  const url = `${siteUrl()}/nemovitost/${p.slug}`;
  for (const c of emails) {
    if (!c.email) continue;
    await queueEmail(db, c.email, `match:${p.id}:${c.id}`, `Nová nabídka podle Vašeho přání: ${p.title}`,
      `Dobrý den${c.firstName ? `, ${c.firstName}` : ""},\n\nmáme novou nabídku, která odpovídá tomu, co hledáte:\n${p.title} (${p.city})\n${url}\n\nPokud už nehledáte, dejte nám prosím vědět.\nDvorek & Klíč Reality`);
    await db.insert(activities).values({ type: "email", userId: user.id, contactId: c.id, propertyId: p.id, body: `Párování: nabídka ${p.refCode} odeslána` });
  }
  await writeAudit(db, { userId: user.id, action: "matching.outreach", entity: "properties", entityId: p.id, diff: { queued: emails.length, skipped: input.contactIds.length - emails.length } });
  return { queued: emails.length, skipped: input.contactIds.length - emails.length };
}
