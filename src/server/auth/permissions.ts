import { and, eq, isNull, or, sql, type SQL } from "drizzle-orm";
import type { AppDb } from "@/server/db/client";
import {
  amlChecks,
  contacts,
  contracts,
  deals,
  inquiries,
  properties,
} from "@/server/db/generated/schema";
import { ForbiddenError, NotFoundError, type SessionUser } from "./types";

/**
 * Serverová podoba matice práv z db/supabase/0002_rls_storage.sql.
 * Každá akce v administraci ověřuje oprávnění tady, nejen skrytím tlačítka.
 * Funkce *Where vrací podmínku pro dotazy (co uživatel vidí), assert* vyhazují
 * ForbiddenError / NotFoundError pro konkrétní záznam.
 */

const TRUE = sql`true`;
const FALSE = sql`false`;

export const isAdmin = (u: SessionUser) => u.role === "admin";
export const isStaffAll = (u: SessionUser) => u.role === "admin" || u.role === "assistant";

// ── Nabídky: čtou všichni zaměstnanci, zapisuje admin a makléř u svých ─────────
export function canEditProperty(u: SessionUser, p: { brokerId: string | null }): boolean {
  return u.role === "admin" || (u.role === "broker" && p.brokerId === u.id);
}

export async function assertPropertyWrite(db: AppDb, u: SessionUser, propertyId: string) {
  const [p] = await db.select({ id: properties.id, brokerId: properties.brokerId }).from(properties).where(eq(properties.id, propertyId)).limit(1);
  if (!p) throw new NotFoundError("Nabídka neexistuje.");
  if (!canEditProperty(u, p)) throw new ForbiddenError("Upravovat můžete jen své nabídky.");
  return p;
}

// ── Kontakty: admin a asistentka vše, makléř své + napojené (jen čtení) ───────
function contactLinkedToBroker(userId: string): SQL {
  return sql`(
    exists (select 1 from inquiries i where i.contact_id = ${contacts.id} and i.assigned_to = ${userId})
    or exists (select 1 from deals d where d.broker_id = ${userId} and ${contacts.id} in (d.seller_contact_id, d.buyer_contact_id))
    or exists (select 1 from event_attendees a join calendar_events e on e.id = a.event_id
               where a.contact_id = ${contacts.id} and e.broker_id = ${userId})
    or exists (select 1 from properties p where p.owner_contact_id = ${contacts.id} and p.broker_id = ${userId}))`;
}

export function contactReadWhere(u: SessionUser): SQL {
  if (isStaffAll(u)) return TRUE;
  return or(eq(contacts.ownerUserId, u.id), contactLinkedToBroker(u.id)) ?? FALSE;
}

export function contactWriteWhere(u: SessionUser): SQL {
  if (isStaffAll(u)) return TRUE;
  return eq(contacts.ownerUserId, u.id);
}

export async function assertContactRead(db: AppDb, u: SessionUser, contactId: string) {
  const [c] = await db.select({ id: contacts.id, ownerUserId: contacts.ownerUserId }).from(contacts)
    .where(eq(contacts.id, contactId)).limit(1);
  if (!c) throw new NotFoundError("Kontakt neexistuje.");
  const [ok] = await db.select({ id: contacts.id }).from(contacts).where(and(eq(contacts.id, contactId), contactReadWhere(u))).limit(1);
  if (!ok) throw new ForbiddenError("K tomuto kontaktu nemáte přístup.");
  return { ...c, canWrite: isStaffAll(u) || c.ownerUserId === u.id };
}

export async function assertContactWrite(db: AppDb, u: SessionUser, contactId: string) {
  const c = await assertContactRead(db, u, contactId);
  if (!c.canWrite) throw new ForbiddenError("Upravovat můžete jen své kontakty.");
  return c;
}

// ── Poptávky: admin a asistentka vše, makléř přiřazené sobě nebo nepřiřazené ──
export function inquiryReadWhere(u: SessionUser): SQL {
  if (isStaffAll(u)) return TRUE;
  return or(eq(inquiries.assignedTo, u.id), isNull(inquiries.assignedTo)) ?? FALSE;
}

export async function assertInquiryWrite(db: AppDb, u: SessionUser, inquiryId: string) {
  const [i] = await db.select({ id: inquiries.id, assignedTo: inquiries.assignedTo, status: inquiries.status,
    contactId: inquiries.contactId, propertyId: inquiries.propertyId, firstResponseAt: inquiries.firstResponseAt })
    .from(inquiries).where(eq(inquiries.id, inquiryId)).limit(1);
  if (!i) throw new NotFoundError("Poptávka neexistuje.");
  if (!isStaffAll(u) && i.assignedTo !== null && i.assignedTo !== u.id) {
    throw new ForbiddenError("Tato poptávka patří jinému makléři.");
  }
  return i;
}

// ── Obchody: makléř své, asistentka čte, admin vše ──────────────────────────
export function dealReadWhere(u: SessionUser): SQL {
  if (isStaffAll(u)) return TRUE;
  return eq(deals.brokerId, u.id);
}

export async function assertDealAccess(db: AppDb, u: SessionUser, dealId: string, mode: "read" | "write") {
  const [d] = await db.select({ id: deals.id, brokerId: deals.brokerId }).from(deals).where(eq(deals.id, dealId)).limit(1);
  if (!d) throw new NotFoundError("Obchod neexistuje.");
  if (u.role === "admin") return d;
  if (u.role === "assistant" && mode === "read") return d;
  if (u.role === "broker" && d.brokerId === u.id) return d;
  throw new ForbiddenError("K tomuto obchodu nemáte přístup.");
}

// ── Smlouvy: admin a asistentka vše, makléř své nebo ze svého obchodu ────────
export function contractReadWhere(u: SessionUser): SQL {
  if (isStaffAll(u)) return TRUE;
  return sql`(${contracts.createdBy} = ${u.id} or exists (select 1 from deals d where d.id = ${contracts.dealId} and d.broker_id = ${u.id}))`;
}

export async function assertContractAccess(db: AppDb, u: SessionUser, contractId: string) {
  const [c] = await db.select({ id: contracts.id }).from(contracts).where(eq(contracts.id, contractId)).limit(1);
  if (!c) throw new NotFoundError("Smlouva neexistuje.");
  const [ok] = await db.select({ id: contracts.id }).from(contracts).where(and(eq(contracts.id, contractId), contractReadWhere(u))).limit(1);
  if (!ok) throw new ForbiddenError("K této smlouvě nemáte přístup.");
  return c;
}

// ── AML: jen admin a makléř, který kontakt vlastní; asistentka nikdy ─────────
export function amlReadWhere(u: SessionUser): SQL {
  if (u.role === "admin") return TRUE;
  if (u.role !== "broker") return FALSE;
  return sql`exists (select 1 from contacts c where c.id = ${amlChecks.contactId} and c.owner_user_id = ${u.id})`;
}

export async function assertAmlAccess(db: AppDb, u: SessionUser, amlId: string) {
  if (u.role === "assistant") throw new ForbiddenError("AML kontroly jsou jen pro makléře a administrátora.");
  const [a] = await db.select({ id: amlChecks.id, contactId: amlChecks.contactId }).from(amlChecks).where(eq(amlChecks.id, amlId)).limit(1);
  if (!a) throw new NotFoundError("Záznam neexistuje.");
  const [ok] = await db.select({ id: amlChecks.id }).from(amlChecks).where(and(eq(amlChecks.id, amlId), amlReadWhere(u))).limit(1);
  if (!ok) throw new ForbiddenError("K této AML kontrole nemáte přístup.");
  return a;
}

export function requireRole(u: SessionUser, ...roles: SessionUser["role"][]) {
  if (!roles.includes(u.role)) throw new ForbiddenError();
}
