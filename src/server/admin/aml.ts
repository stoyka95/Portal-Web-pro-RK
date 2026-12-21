import "server-only";
import { and, desc, eq, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { AppDb } from "@/server/db/client";
import { amlChecks, appUsers, contacts, deals, properties, settings } from "@/server/db/generated/schema";
import { writeAudit } from "@/server/audit";
import { amlReadWhere, assertAmlAccess, assertContactRead } from "@/server/auth/permissions";
import { ForbiddenError, type SessionUser } from "@/server/auth/types";
import { pragueDateKey } from "@/lib/time";
import { contactName } from "./contacts";

export const AML_DOC_TYPES = ["id_card", "passport", "other"] as const;
export const amlDocLabel: Record<string, string> = { id_card: "Občanský průkaz", passport: "Cestovní pas", other: "Jiný doklad" };
export const AML_RISKS = ["low", "medium", "high"] as const;
export const amlRiskLabel: Record<string, string> = { low: "Nízké", medium: "Střední", high: "Vysoké" };

/** Prahy a retence jsou nastavitelné (výklad u pronájmu se liší, retence se má zkrátit). */
export const amlSettingsSchema = z.object({
  thresholdEur: z.number().int().min(0).max(10_000_000).default(15_000),
  rentMonthlyEur: z.number().int().min(0).max(1_000_000).default(10_000),
  eurCzk: z.number().min(1).max(100).default(25),
  retentionYears: z.number().int().min(1).max(30).default(10),
});
export type AmlSettings = z.infer<typeof amlSettingsSchema>;

export async function getAmlSettings(db: AppDb): Promise<AmlSettings> {
  const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, "aml"));
  const parsed = amlSettingsSchema.safeParse(row?.value ?? {});
  return parsed.success ? parsed.data : amlSettingsSchema.parse({});
}

function assertAmlRole(u: SessionUser) {
  if (u.role === "assistant") throw new ForbiddenError("AML kontroly jsou jen pro makléře a administrátora.");
}

/** Číslo dokladu v seznamech jen zamaskované. */
export function maskDocNumber(n: string): string {
  if (n.length <= 3) return "•••";
  return `${"•".repeat(Math.min(6, n.length - 3))}${n.slice(-3)}`;
}

export async function listAml(db: AppDb, user: SessionUser) {
  assertAmlRole(user);
  const rows = await db
    .select({ a: amlChecks, first: contacts.firstName, last: contacts.lastName, company: contacts.companyName, byFirst: appUsers.firstName, byLast: appUsers.lastName })
    .from(amlChecks)
    .innerJoin(contacts, eq(contacts.id, amlChecks.contactId))
    .leftJoin(appUsers, eq(appUsers.id, amlChecks.performedBy))
    .where(amlReadWhere(user))
    .orderBy(desc(amlChecks.performedAt))
    .limit(300);
  return rows.map((r) => ({
    id: r.a.id, contactId: r.a.contactId, dealId: r.a.dealId, contact: contactName({ firstName: r.first, lastName: r.last, companyName: r.company }),
    docType: r.a.idDocType, docMasked: maskDocNumber(r.a.idDocNumber), docValidUntil: r.a.idDocValidUntil, isPep: r.a.isPep,
    sanctionsCheckedAt: r.a.sanctionsCheckedAt, risk: r.a.risk, performedAt: r.a.performedAt, retainUntil: r.a.retainUntil,
    by: r.byFirst ? `${r.byFirst} ${r.byLast}` : null,
  }));
}

/** Detail s celým číslem dokladu – každé zobrazení jde do auditu. */
export async function getAmlCheck(db: AppDb, user: SessionUser, id: string) {
  await assertAmlAccess(db, user, id);
  const [r] = await db
    .select({ a: amlChecks, first: contacts.firstName, last: contacts.lastName, company: contacts.companyName, byFirst: appUsers.firstName, byLast: appUsers.lastName })
    .from(amlChecks)
    .innerJoin(contacts, eq(contacts.id, amlChecks.contactId))
    .leftJoin(appUsers, eq(appUsers.id, amlChecks.performedBy))
    .where(eq(amlChecks.id, id));
  await writeAudit(db, { userId: user.id, action: "aml.view", entity: "aml_checks", entityId: id });
  return { ...r!.a, contact: contactName({ firstName: r!.first, lastName: r!.last, companyName: r!.company }), by: r!.byFirst ? `${r!.byFirst} ${r!.byLast}` : null };
}

const optDate = z.preprocess((v) => (v === "" ? null : v), z.iso.date("Zadejte datum.").nullable().default(null));
export const amlCheckSchema = z.object({
  contactId: z.uuid("Vyberte kontakt."),
  dealId: z.preprocess((v) => (v === "" ? null : v), z.uuid().nullable().default(null)),
  idDocType: z.enum(AML_DOC_TYPES),
  idDocNumber: z.string().trim().min(4, "Zadejte číslo dokladu.").max(40),
  idDocValidUntil: optDate,
  isPep: z.boolean().default(false),
  sanctionsChecked: z.boolean().default(false),
  risk: z.enum(AML_RISKS).default("low"),
});

export async function createAmlCheck(db: AppDb, user: SessionUser, input: z.infer<typeof amlCheckSchema>) {
  assertAmlRole(user);
  const c = await assertContactRead(db, user, input.contactId);
  if (user.role === "broker" && !c.canWrite) throw new ForbiddenError("AML kontrolu zakládáte jen u svého kontaktu.");
  if (input.idDocValidUntil && input.idDocValidUntil < pragueDateKey(new Date())) throw new z.ZodError([{ code: "custom", path: ["idDocValidUntil"], message: "Doklad je neplatný.", input: input.idDocValidUntil }]);
  if (input.dealId) {
    const [d] = await db.select({ id: deals.id }).from(deals)
      .where(and(eq(deals.id, input.dealId), or(eq(deals.sellerContactId, input.contactId), eq(deals.buyerContactId, input.contactId))));
    if (!d) throw new z.ZodError([{ code: "custom", path: ["dealId"], message: "Obchod nepatří k tomuto kontaktu.", input: input.dealId }]);
  }
  const cfg = await getAmlSettings(db);
  const [y, m, d] = pragueDateKey(new Date()).split("-");
  const retainUntil = `${Number(y) + cfg.retentionYears}-${m}-${d}`;
  const [row] = await db.insert(amlChecks).values({
    contactId: input.contactId, dealId: input.dealId, idDocType: input.idDocType, idDocNumber: input.idDocNumber.toUpperCase(),
    idDocValidUntil: input.idDocValidUntil, isPep: input.isPep, risk: input.isPep && input.risk === "low" ? "medium" : input.risk,
    sanctionsCheckedAt: input.sanctionsChecked ? new Date().toISOString() : null, performedBy: user.id, retainUntil,
  }).returning({ id: amlChecks.id });
  await writeAudit(db, { userId: user.id, action: "aml.create", entity: "aml_checks", entityId: row!.id, diff: { contactId: input.contactId, dealId: input.dealId, risk: input.risk, isPep: input.isPep } });
  return row!.id;
}

/**
 * Obchody nad prahem bez AML kontroly kupujícího ani prodávajícího.
 * Prodej: cena ≥ práh × kurz. Pronájem: měsíční nájem ≥ práh pro nájem.
 */
export async function dealsMissingAml(db: AppDb, user: SessionUser) {
  assertAmlRole(user);
  const cfg = await getAmlSettings(db);
  const saleCzk = cfg.thresholdEur * cfg.eurCzk;
  const rentCzk = cfg.rentMonthlyEur * cfg.eurCzk;
  const rows = await db
    .select({ id: deals.id, stage: deals.stage, price: sql<number | null>`coalesce(${deals.priceAgreedCzk}, ${properties.priceCzk})`, offerType: properties.offerType, title: properties.title })
    .from(deals)
    .innerJoin(properties, eq(properties.id, deals.propertyId))
    .where(and(
      isNull(deals.closedAt),
      user.role === "broker" ? eq(deals.brokerId, user.id) : undefined,
      sql`not exists (select 1 from aml_checks x where x.deal_id = deals.id or x.contact_id in (deals.buyer_contact_id, deals.seller_contact_id))`,
      sql`deals.stage not in ('lead', 'done', 'lost')`,
    ));
  return rows
    .filter((r) => r.price !== null && Number(r.price) >= (r.offerType === "rent" ? rentCzk : saleCzk))
    .map((r) => ({ ...r, price: Number(r.price) }));
}

export async function amlContactOptions(db: AppDb, user: SessionUser) {
  assertAmlRole(user);
  return db.select({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, companyName: contacts.companyName })
    .from(contacts)
    .where(and(isNull(contacts.anonymizedAt), user.role === "broker" ? eq(contacts.ownerUserId, user.id) : undefined))
    .orderBy(contacts.lastName)
    .limit(500);
}
