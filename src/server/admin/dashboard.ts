import { and, asc, count, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import type { AppDb } from "@/server/db/client";
import { appUsers, contacts, contracts, deals, documents, inquiries, portalPublications, portals, properties, tasks } from "@/server/db/generated/schema";
import { contractReadWhere, dealReadWhere, inquiryReadWhere, isStaffAll } from "@/server/auth/permissions";
import type { SessionUser } from "@/server/auth/types";
import { listEvents } from "./calendar";
import { commissionSummary } from "./deals";
import { medianFirstResponse } from "./inquiries";
import { pragueTime, pragueToday } from "@/lib/time";

const TRUE = sql`true`;

/** Vše pro úvodní přehled; rozsah dat odpovídá oprávněním uživatele. */
export async function dashboardData(db: AppDb, user: SessionUser, now = new Date()) {
  const staff = isStaffAll(user);
  const [y, m, d] = pragueToday(now);
  const dayStart = pragueTime(y, m, d);
  const dayEnd = pragueTime(y, m, d + 1);
  const nowIso = now.toISOString();
  const in30 = new Date(now.getTime() + 30 * 86_400_000).toISOString().slice(0, 10);
  const in60 = new Date(now.getTime() + 60 * 86_400_000).toISOString().slice(0, 10);
  const ownProps = staff ? TRUE : eq(properties.brokerId, user.id);

  const [[newCount], newInquiries, todayEvents, overdueTasks, toSign, pubErrors, expiringExclusive, expiringPenb, stages, money, median] = await Promise.all([
    db.select({ n: count() }).from(inquiries).where(and(eq(inquiries.status, "new"), inquiryReadWhere(user))),
    db.select({ id: inquiries.id, createdAt: inquiries.createdAt, kind: inquiries.kind, assignedTo: inquiries.assignedTo,
      firstName: contacts.firstName, lastName: contacts.lastName, companyName: contacts.companyName, ref: properties.refCode })
      .from(inquiries).innerJoin(contacts, eq(contacts.id, inquiries.contactId)).leftJoin(properties, eq(properties.id, inquiries.propertyId))
      .where(and(eq(inquiries.status, "new"), inquiryReadWhere(user))).orderBy(asc(inquiries.createdAt)).limit(6),
    listEvents(db, user, dayStart, dayEnd, staff ? undefined : user.id),
    db.select({ id: tasks.id, title: tasks.title, dueAt: tasks.dueAt, priority: tasks.priority }).from(tasks)
      .where(and(isNull(tasks.doneAt), lt(tasks.dueAt, nowIso), user.role === "admin" ? TRUE : eq(tasks.assigneeId, user.id)))
      .orderBy(asc(tasks.dueAt)).limit(8),
    db.select({ id: contracts.id, number: contracts.number, status: contracts.status, createdAt: contracts.createdAt, ref: properties.refCode })
      .from(contracts).leftJoin(properties, eq(properties.id, contracts.propertyId))
      .where(and(inArray(contracts.status, ["sent", "partially_signed"]), contractReadWhere(user))).orderBy(asc(contracts.createdAt)).limit(8),
    db.select({ id: portalPublications.id, propertyId: properties.id, ref: properties.refCode, portal: portals.name, error: portalPublications.lastError })
      .from(portalPublications).innerJoin(properties, eq(properties.id, portalPublications.propertyId)).innerJoin(portals, eq(portals.id, portalPublications.portalId))
      .where(and(eq(portalPublications.status, "error"), ownProps)).limit(8),
    db.select({ id: contracts.id, number: contracts.number, validUntil: contracts.validUntil, ref: properties.refCode, propertyId: properties.id })
      .from(contracts).leftJoin(properties, eq(properties.id, contracts.propertyId))
      .where(and(eq(contracts.exclusive, true), eq(contracts.status, "signed"), sql`${contracts.validUntil} between ${nowIso.slice(0, 10)}::date and ${in30}::date`, contractReadWhere(user)))
      .orderBy(asc(contracts.validUntil)).limit(8),
    db.select({ id: documents.id, validUntil: documents.validUntil, ref: properties.refCode, propertyId: properties.id })
      .from(documents).innerJoin(properties, eq(properties.id, documents.propertyId))
      .where(and(eq(documents.kind, "penb"), sql`${documents.validUntil} <= ${in60}::date`, inArray(properties.status, ["preparing", "published", "reserved"]), ownProps))
      .orderBy(asc(documents.validUntil)).limit(8),
    db.select({ stage: deals.stage, n: count() }).from(deals).where(and(dealReadWhere(user), sql`${deals.stage} not in ('done','lost')`)).groupBy(deals.stage),
    commissionSummary(db, user),
    medianFirstResponse(db, user),
  ]);

  const performance = staff ? await brokerPerformance(db) : null;
  return { now: now.getTime(), newCount: newCount?.n ?? 0, newInquiries, todayEvents, overdueTasks, toSign, pubErrors, expiringExclusive, expiringPenb, stages, money, median, performance };
}

/** Výkon makléřů letos: aktivní nabídky, otevřené a uzavřené obchody, vybraná provize. */
async function brokerPerformance(db: AppDb) {
  const rows = await db
    .select({
      id: appUsers.id, first: appUsers.firstName, last: appUsers.lastName,
      active: sql<number>`(select count(*)::int from properties p where p.broker_id = app_users.id and p.status in ('published','reserved'))`,
      open: sql<number>`(select count(*)::int from deals d where d.broker_id = app_users.id and d.stage not in ('done','lost'))`,
      won: sql<number>`(select count(*)::int from deals d where d.broker_id = app_users.id and d.stage = 'done' and d.closed_at >= date_trunc('year', now()))`,
      commission: sql<number>`(select coalesce(sum(d.commission_czk), 0)::bigint from deals d where d.broker_id = app_users.id and d.stage = 'done' and d.closed_at >= date_trunc('year', now()))`,
    })
    .from(appUsers)
    .where(and(eq(appUsers.active, true), eq(appUsers.role, "broker")));
  return rows.map((r) => ({ ...r, commission: Number(r.commission) })).sort((a, b) => b.commission - a.commission || b.won - a.won);
}
