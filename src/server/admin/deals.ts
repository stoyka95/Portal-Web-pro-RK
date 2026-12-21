import { aliasedTable, and, asc, desc, eq, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { AppDb } from "@/server/db/client";
import {
  activities,
  appUsers,
  calendarEvents,
  contacts,
  contracts,
  dealChecklistItems,
  deals,
  properties,
  tasks,
} from "@/server/db/generated/schema";
import { writeAudit } from "@/server/audit";
import { assertDealAccess, contractReadWhere, dealReadWhere } from "@/server/auth/permissions";
import { ForbiddenError, NotFoundError, type SessionUser } from "@/server/auth/types";
import { zNumber } from "./form-data";

export const DEAL_STAGES = [
  "lead", "acquisition", "brokerage_signed", "marketing", "reservation", "purchase_contract", "escrow", "cadastre", "handover", "done", "lost",
] as const;
export type DealStage = (typeof DEAL_STAGES)[number];
export const OPEN_STAGES = DEAL_STAGES.filter((s) => s !== "done" && s !== "lost");

export const dealStageLabel: Record<DealStage, string> = {
  lead: "Zájem o spolupráci",
  acquisition: "Nabírání",
  brokerage_signed: "Smlouva o zprostředkování",
  marketing: "Inzerce",
  reservation: "Rezervace",
  purchase_contract: "Kupní smlouva",
  escrow: "Úschova",
  cadastre: "Katastr",
  handover: "Předání",
  done: "Dokončeno",
  lost: "Ztraceno",
};

/** Kontrolní seznam: bod → popisek a fáze, ve které se má nejpozději splnit. */
export const CHECKLIST = [
  { key: "ownership_extract", label: "List vlastnictví ověřen", stage: "acquisition" },
  { key: "penb", label: "PENB (průkaz energetické náročnosti)", stage: "marketing" },
  { key: "reservation", label: "Rezervační smlouva a záloha", stage: "reservation" },
  { key: "purchase_contract", label: "Kupní (nájemní) smlouva podepsána", stage: "purchase_contract" },
  { key: "escrow", label: "Kupní cena v úschově", stage: "escrow" },
  { key: "cadastre", label: "Vklad do katastru zapsán", stage: "cadastre" },
  { key: "handover", label: "Předávací protokol", stage: "handover" },
] as const satisfies readonly { key: string; label: string; stage: DealStage }[];
export type ChecklistKey = (typeof CHECKLIST)[number]["key"];
export const CHECKLIST_KEYS = CHECKLIST.map((c) => c.key) as [ChecklistKey, ...ChecklistKey[]];

const stageIndex = (s: string) => DEAL_STAGES.indexOf(s as DealStage);

/** Body seznamu, které už podle fáze měly být hotové, a nejsou. */
export function overdueChecklist(stage: string, done: Set<string>): ChecklistKey[] {
  if (stage === "lost") return [];
  const at = stage === "done" ? DEAL_STAGES.length : stageIndex(stage);
  return CHECKLIST.filter((c) => stageIndex(c.stage) < at && !done.has(c.key)).map((c) => c.key);
}

const seller = aliasedTable(contacts, "seller");
const buyer = aliasedTable(contacts, "buyer");
const name = (first: string | null, last: string | null, company: string | null) => company ?? ([first, last].filter(Boolean).join(" ") || null);

export type DealListFilters = { q?: string; stage?: string; broker?: string; open?: boolean; propertyId?: string };

export async function listDeals(db: AppDb, user: SessionUser, f: DealListFilters) {
  const where: SQL[] = [dealReadWhere(user)];
  if (f.stage && (DEAL_STAGES as readonly string[]).includes(f.stage)) where.push(eq(deals.stage, f.stage));
  else if (f.open) where.push(sql`${deals.stage} not in ('done','lost')`);
  if (f.broker && /^[0-9a-f-]{36}$/.test(f.broker)) where.push(eq(deals.brokerId, f.broker));
  if (f.propertyId) where.push(eq(deals.propertyId, f.propertyId));
  if (f.q) {
    const q = `%${f.q}%`;
    where.push(or(ilike(properties.title, q), ilike(properties.refCode, q), ilike(seller.lastName, q), ilike(buyer.lastName, q)) ?? sql`true`);
  }
  const rows = await db
    .select({
      id: deals.id, stage: deals.stage, priceAgreedCzk: deals.priceAgreedCzk, commissionCzk: deals.commissionCzk,
      expectedClose: deals.expectedClose, closedAt: deals.closedAt, createdAt: deals.createdAt, brokerId: deals.brokerId,
      propertyId: properties.id, propertyTitle: properties.title, propertyRef: properties.refCode,
      sellerFirst: seller.firstName, sellerLast: seller.lastName, sellerCompany: seller.companyName,
      buyerFirst: buyer.firstName, buyerLast: buyer.lastName, buyerCompany: buyer.companyName,
      brokerFirst: appUsers.firstName, brokerLast: appUsers.lastName,
      checklistDone: sql<number>`(select count(*)::int from deal_checklist_items c where c.deal_id = deals.id and c.done_at is not null)`,
    })
    .from(deals)
    .innerJoin(properties, eq(properties.id, deals.propertyId))
    .leftJoin(seller, eq(seller.id, deals.sellerContactId))
    .leftJoin(buyer, eq(buyer.id, deals.buyerContactId))
    .leftJoin(appUsers, eq(appUsers.id, deals.brokerId))
    .where(and(...where))
    .orderBy(asc(deals.expectedClose), desc(deals.createdAt))
    .limit(500);
  return rows.map((r) => ({
    ...r,
    priceAgreedCzk: r.priceAgreedCzk === null ? null : Number(r.priceAgreedCzk),
    sellerName: name(r.sellerFirst, r.sellerLast, r.sellerCompany),
    buyerName: name(r.buyerFirst, r.buyerLast, r.buyerCompany),
    brokerName: r.brokerFirst ? `${r.brokerFirst} ${r.brokerLast}` : null,
  }));
}
export type DealRow = Awaited<ReturnType<typeof listDeals>>[number];

export async function getDeal(db: AppDb, user: SessionUser, id: string) {
  await assertDealAccess(db, user, id, "read");
  const [row] = (await listDealsById(db, id));
  if (!row) throw new NotFoundError("Obchod neexistuje.");
  const checklist = await db.select().from(dealChecklistItems).where(eq(dealChecklistItems.dealId, id));
  const events = await db.select().from(calendarEvents).where(eq(calendarEvents.dealId, id)).orderBy(desc(calendarEvents.startsAt));
  const taskRows = await db.select().from(tasks).where(eq(tasks.dealId, id)).orderBy(asc(tasks.doneAt), asc(tasks.dueAt));
  const contractRows = await db.select({ id: contracts.id, number: contracts.number, status: contracts.status, createdAt: contracts.createdAt })
    .from(contracts).where(and(eq(contracts.dealId, id), contractReadWhere(user)));
  const acts = await db.select({ a: activities, first: appUsers.firstName, last: appUsers.lastName }).from(activities)
    .leftJoin(appUsers, eq(appUsers.id, activities.userId)).where(eq(activities.dealId, id)).orderBy(desc(activities.createdAt)).limit(100);
  const done = new Set(checklist.filter((c) => c.doneAt).map((c) => c.item));
  return {
    deal: row,
    canWrite: user.role === "admin" || (user.role === "broker" && row.brokerId === user.id),
    checklist: CHECKLIST.map((c) => {
      const item = checklist.find((x) => x.item === c.key);
      return { ...c, doneAt: item?.doneAt ?? null, note: item?.note ?? null };
    }),
    overdue: overdueChecklist(row.stage, done),
    events,
    tasks: taskRows,
    contracts: contractRows,
    activities: acts,
  };
}

async function listDealsById(db: AppDb, id: string) {
  const rows = await db
    .select({
      id: deals.id, stage: deals.stage, priceAgreedCzk: deals.priceAgreedCzk, commissionCzk: deals.commissionCzk,
      expectedClose: deals.expectedClose, closedAt: deals.closedAt, createdAt: deals.createdAt, brokerId: deals.brokerId,
      propertyId: deals.propertyId, sellerContactId: deals.sellerContactId, buyerContactId: deals.buyerContactId,
      propertyTitle: properties.title, propertyRef: properties.refCode, offerType: properties.offerType,
      sellerFirst: seller.firstName, sellerLast: seller.lastName, sellerCompany: seller.companyName,
      buyerFirst: buyer.firstName, buyerLast: buyer.lastName, buyerCompany: buyer.companyName,
      brokerFirst: appUsers.firstName, brokerLast: appUsers.lastName,
    })
    .from(deals)
    .innerJoin(properties, eq(properties.id, deals.propertyId))
    .leftJoin(seller, eq(seller.id, deals.sellerContactId))
    .leftJoin(buyer, eq(buyer.id, deals.buyerContactId))
    .leftJoin(appUsers, eq(appUsers.id, deals.brokerId))
    .where(eq(deals.id, id))
    .limit(1);
  return rows.map((r) => ({
    ...r,
    priceAgreedCzk: r.priceAgreedCzk === null ? null : Number(r.priceAgreedCzk),
    sellerName: name(r.sellerFirst, r.sellerLast, r.sellerCompany),
    buyerName: name(r.buyerFirst, r.buyerLast, r.buyerCompany),
    brokerName: r.brokerFirst ? `${r.brokerFirst} ${r.brokerLast}` : null,
  }));
}

// ── Změny ───────────────────────────────────────────────────────────────────
export const dealSchema = z.object({
  propertyId: z.uuid("Vyberte nabídku."),
  sellerContactId: z.uuid().nullable().default(null),
  buyerContactId: z.uuid().nullable().default(null),
  brokerId: z.uuid().nullable().default(null),
  priceAgreedCzk: zNumber({ min: 0, max: 10_000_000_000 }).default(null),
  commissionCzk: zNumber({ min: 0, max: 100_000_000 }).default(null),
  expectedClose: z.iso.date("Datum ve tvaru RRRR-MM-DD.").nullable().default(null),
});

export async function createDeal(db: AppDb, user: SessionUser, input: z.infer<typeof dealSchema>) {
  if (user.role === "assistant") throw new ForbiddenError("Obchody zakládá makléř nebo administrátor.");
  const brokerId = user.role === "broker" ? user.id : (input.brokerId ?? user.id);
  const [p] = await db.select({ id: properties.id, ownerContactId: properties.ownerContactId }).from(properties).where(eq(properties.id, input.propertyId)).limit(1);
  if (!p) throw new NotFoundError("Nabídka neexistuje.");
  const [row] = await db.insert(deals).values({
    propertyId: input.propertyId,
    sellerContactId: input.sellerContactId ?? p.ownerContactId,
    buyerContactId: input.buyerContactId,
    brokerId,
    stage: "lead",
    priceAgreedCzk: input.priceAgreedCzk,
    commissionCzk: input.commissionCzk,
    expectedClose: input.expectedClose,
  }).returning({ id: deals.id });
  if (!row) throw new Error("Obchod se nepodařilo založit.");
  await writeAudit(db, { userId: user.id, action: "deal.create", entity: "deals", entityId: row.id });
  return row;
}

export const dealUpdateSchema = z.object({
  priceAgreedCzk: zNumber({ min: 0, max: 10_000_000_000 }),
  commissionCzk: zNumber({ min: 0, max: 100_000_000 }),
  expectedClose: z.iso.date("Datum ve tvaru RRRR-MM-DD.").nullable(),
  buyerContactId: z.uuid().nullable(),
}).partial();

export async function updateDeal(db: AppDb, user: SessionUser, id: string, patch: z.infer<typeof dealUpdateSchema>) {
  await assertDealAccess(db, user, id, "write");
  if (Object.keys(patch).length === 0) return;
  await db.update(deals).set(patch).where(eq(deals.id, id));
  await writeAudit(db, { userId: user.id, action: "deal.update", entity: "deals", entityId: id, diff: patch });
}

export async function moveDealStage(db: AppDb, user: SessionUser, id: string, stage: DealStage) {
  await assertDealAccess(db, user, id, "write");
  const [d] = await db.select({ stage: deals.stage, propertyId: deals.propertyId }).from(deals).where(eq(deals.id, id));
  if (!d || d.stage === stage) return;
  await db.transaction(async (tx) => {
    await tx.update(deals).set({ stage, closedAt: stage === "done" || stage === "lost" ? sql`now()` : null }).where(eq(deals.id, id));
    await tx.insert(activities).values({ type: "status_change", userId: user.id, dealId: id, propertyId: d.propertyId,
      body: `Obchod: ${dealStageLabel[d.stage as DealStage]} → ${dealStageLabel[stage]}` });
    await writeAudit(tx, { userId: user.id, action: "deal.stage", entity: "deals", entityId: id, diff: { stage: { from: d.stage, to: stage } } });
  });
}

export async function setChecklistItem(db: AppDb, user: SessionUser, dealId: string, item: ChecklistKey, done: boolean, note?: string | null) {
  await assertDealAccess(db, user, dealId, "write");
  await db.insert(dealChecklistItems)
    .values({ dealId, item, doneAt: done ? sql`now()` : null, doneBy: done ? user.id : null, note: note ?? null })
    .onConflictDoUpdate({
      target: [dealChecklistItems.dealId, dealChecklistItems.item],
      set: { doneAt: done ? sql`now()` : null, doneBy: done ? user.id : null, ...(note !== undefined ? { note } : {}) },
    });
  await writeAudit(db, { userId: user.id, action: done ? "deal.check" : "deal.uncheck", entity: "deals", entityId: dealId, diff: { item } });
}

/** Provize: očekávaná z otevřených obchodů, vybraná z dokončených v tomto roce. */
export async function commissionSummary(db: AppDb, user: SessionUser) {
  const [r] = await db
    .select({
      expected: sql<number>`coalesce(sum(${deals.commissionCzk}) filter (where ${deals.stage} not in ('done','lost')), 0)::bigint`,
      collected: sql<number>`coalesce(sum(${deals.commissionCzk}) filter (where ${deals.stage} = 'done' and ${deals.closedAt} >= date_trunc('year', now())), 0)::bigint`,
    })
    .from(deals)
    .where(dealReadWhere(user));
  return { expected: Number(r?.expected ?? 0), collected: Number(r?.collected ?? 0) };
}

/** Kandidáti na kupujícího: zájemci z poptávek k nabídce a dosavadní kupující. */
export async function buyerOptions(db: AppDb, propertyId: string, current: string | null) {
  const rows = await db
    .selectDistinct({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, companyName: contacts.companyName })
    .from(contacts)
    .where(and(isNull(contacts.anonymizedAt), or(
      sql`${contacts.id} in (select contact_id from inquiries where property_id = ${propertyId})`,
      current ? eq(contacts.id, current) : undefined,
    )))
    .limit(100);
  return rows.map((r) => ({ id: r.id, label: name(r.firstName, r.lastName, r.companyName) ?? "Bez jména" }));
}
