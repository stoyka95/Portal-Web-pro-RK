import { and, asc, count, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { AppDb } from "@/server/db/client";
import {
  activities,
  amlChecks,
  appUsers,
  calendarEvents,
  contacts,
  contractParties,
  contracts,
  deals,
  demands,
  documents,
  eventAttendees,
  inquiries,
  properties,
  tasks,
} from "@/server/db/generated/schema";
import { diffOf, writeAudit } from "@/server/audit";
import { assertContactRead, assertContactWrite, contactReadWhere, contractReadWhere, isStaffAll } from "@/server/auth/permissions";
import { ForbiddenError, NotFoundError, type SessionUser } from "@/server/auth/types";

export const contactName = (c: { firstName: string | null; lastName: string | null; companyName: string | null }) =>
  c.companyName ?? ([c.firstName, c.lastName].filter(Boolean).join(" ") || "Bez jména");

export const ACTIVITY_TYPES = ["call", "email", "note", "sms", "meeting"] as const;
export const activityLabel: Record<string, string> = {
  call: "Hovor", email: "E-mail", note: "Poznámka", sms: "SMS", meeting: "Schůzka", status_change: "Změna stavu",
};
export const gdprBasisLabel: Record<string, string> = {
  contract: "Smlouva", legal_obligation: "Právní povinnost", consent: "Souhlas", legitimate_interest: "Oprávněný zájem",
};

// ── Seznam ──────────────────────────────────────────────────────────────────
export type ContactListFilters = { q?: string; typ?: string; mine?: boolean; page?: number };

export async function listContacts(db: AppDb, user: SessionUser, f: ContactListFilters) {
  const where: SQL[] = [contactReadWhere(user), isNull(contacts.anonymizedAt)];
  if (f.mine) where.push(eq(contacts.ownerUserId, user.id));
  if (f.typ === "majitel") where.push(sql`exists (select 1 from properties p where p.owner_contact_id = ${contacts.id})`);
  if (f.typ === "zajemce") where.push(sql`(exists (select 1 from demands d where d.contact_id = ${contacts.id}) or exists (select 1 from inquiries i where i.contact_id = ${contacts.id}))`);
  if (f.typ === "firma") where.push(eq(contacts.kind, "company"));
  if (f.q) {
    const q = `%${f.q}%`;
    const digits = f.q.replace(/\D/g, "");
    where.push(or(
      ilike(contacts.lastName, q), ilike(contacts.firstName, q), ilike(contacts.companyName, q), ilike(contacts.email, q), ilike(contacts.city, q),
      digits.length >= 3 ? sql`regexp_replace(coalesce(${contacts.phone}, ''), '\\D', '', 'g') like ${`%${digits}%`}` : undefined,
    ) ?? sql`true`);
  }
  const pageSize = 30;
  const page = Math.max(1, f.page ?? 1);
  const [total] = await db.select({ n: count() }).from(contacts).where(and(...where));
  const rows = await db
    .select({
      id: contacts.id, kind: contacts.kind, firstName: contacts.firstName, lastName: contacts.lastName, companyName: contacts.companyName,
      email: contacts.email, phone: contacts.phone, city: contacts.city, source: contacts.source, createdAt: contacts.createdAt,
      ownerUserId: contacts.ownerUserId, ownerFirst: appUsers.firstName, ownerLast: appUsers.lastName,
      marketing: contacts.marketingConsentAt,
      owns: sql<number>`(select count(*)::int from properties p where p.owner_contact_id = ${contacts.id})`,
      openInquiries: sql<number>`(select count(*)::int from inquiries i where i.contact_id = ${contacts.id} and i.status not in ('won','lost'))`,
    })
    .from(contacts)
    .leftJoin(appUsers, eq(appUsers.id, contacts.ownerUserId))
    .where(and(...where))
    .orderBy(desc(contacts.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  return { total: total?.n ?? 0, page, pageSize, rows };
}

// ── Detail a časová osa ─────────────────────────────────────────────────────
export type TimelineItem = { at: string; kind: string; title: string; body?: string | null; href?: string; by?: string | null };

export async function getContact(db: AppDb, user: SessionUser, id: string) {
  const access = await assertContactRead(db, user, id);
  const [c] = await db.select().from(contacts).where(eq(contacts.id, id)).limit(1);
  if (!c) throw new NotFoundError();
  const [owner] = c.ownerUserId ? await db.select({ first: appUsers.firstName, last: appUsers.lastName }).from(appUsers).where(eq(appUsers.id, c.ownerUserId)).limit(1) : [];

  const acts = await db.select({ a: activities, first: appUsers.firstName, last: appUsers.lastName }).from(activities)
    .leftJoin(appUsers, eq(appUsers.id, activities.userId)).where(eq(activities.contactId, id)).orderBy(desc(activities.createdAt)).limit(200);
  const inqs = await db.select({ id: inquiries.id, kind: inquiries.kind, status: inquiries.status, message: inquiries.message, createdAt: inquiries.createdAt, propertyTitle: properties.title })
    .from(inquiries).leftJoin(properties, eq(properties.id, inquiries.propertyId)).where(eq(inquiries.contactId, id)).orderBy(desc(inquiries.createdAt));
  const events = await db.select({ id: calendarEvents.id, type: calendarEvents.type, title: calendarEvents.title, startsAt: calendarEvents.startsAt, status: calendarEvents.status, feedback: calendarEvents.feedback })
    .from(eventAttendees).innerJoin(calendarEvents, eq(calendarEvents.id, eventAttendees.eventId)).where(eq(eventAttendees.contactId, id));
  const dealRows = await db.select({ id: deals.id, stage: deals.stage, createdAt: deals.createdAt, brokerId: deals.brokerId, propertyTitle: properties.title, seller: deals.sellerContactId })
    .from(deals).innerJoin(properties, eq(properties.id, deals.propertyId))
    .where(or(eq(deals.sellerContactId, id), eq(deals.buyerContactId, id)));
  const contractRows = await db.select({ id: contracts.id, number: contracts.number, status: contracts.status, createdAt: contracts.createdAt, signedAt: contracts.signedAt })
    .from(contractParties).innerJoin(contracts, eq(contracts.id, contractParties.contractId)).where(and(eq(contractParties.contactId, id), contractReadWhere(user)));
  const docRows = await db.select({ id: documents.id, kind: documents.kind, name: documents.name, createdAt: documents.createdAt, validUntil: documents.validUntil })
    .from(documents).where(and(eq(documents.contactId, id), user.role === "assistant" ? sql`${documents.kind} <> 'id_copy'` : undefined));
  const owned = await db.select({ id: properties.id, title: properties.title, refCode: properties.refCode, status: properties.status })
    .from(properties).where(eq(properties.ownerContactId, id));
  const demandRows = await db.select().from(demands).where(eq(demands.contactId, id)).orderBy(desc(demands.createdAt));

  // Makléř vidí obchody jen své; smlouvy a dokumenty filtrujeme stejně jako v jejich modulech.
  const visibleDeals = dealRows.filter((d) => isStaffAll(user) || d.brokerId === user.id);

  const timeline: TimelineItem[] = [
    ...acts.map(({ a, first, last }) => ({ at: a.createdAt, kind: a.type, title: activityLabel[a.type] ?? a.type, body: a.body, by: first ? `${first} ${last}` : null })),
    ...inqs.map((i) => ({ at: i.createdAt, kind: "inquiry", title: `Poptávka${i.propertyTitle ? `: ${i.propertyTitle}` : ""}`, body: i.message, href: `/admin/poptavky/${i.id}` })),
    ...events.map((e) => ({ at: e.startsAt, kind: "event", title: e.title, body: e.feedback ? `Zpětná vazba: ${e.feedback}` : null })),
    ...visibleDeals.map((d) => ({ at: d.createdAt, kind: "deal", title: `Obchod: ${d.propertyTitle}`, href: `/admin/obchody/${d.id}` })),
    ...contractRows.map((k) => ({ at: k.signedAt ?? k.createdAt, kind: "contract", title: `Smlouva ${k.number}`, href: `/admin/smlouvy/${k.id}` })),
    ...docRows.map((d) => ({ at: d.createdAt, kind: "document", title: `Dokument: ${d.name}` })),
  ].sort((a, b) => (a.at < b.at ? 1 : -1));

  return {
    contact: c,
    ownerName: owner ? `${owner.first} ${owner.last}` : null,
    canWrite: access.canWrite,
    timeline,
    inquiries: inqs,
    owned,
    demands: demandRows,
    deals: visibleDeals,
  };
}

// ── Úpravy ──────────────────────────────────────────────────────────────────
const optText = (max: number) => z.string().trim().max(max, `Nejvýše ${max} znaků.`).nullable().default(null);

export const contactSchema = z
  .object({
    kind: z.enum(["person", "company"]).default("person"),
    firstName: optText(80),
    lastName: optText(80),
    companyName: optText(160),
    companyIdNo: z.string().trim().regex(/^\d{8}$/, "IČO má 8 číslic.").nullable().default(null),
    email: z.email("Zadejte platný e-mail.").nullable().default(null),
    phone: z.string().trim().regex(/^\+?[\d ]{9,16}$/, "Telefon ve tvaru +420 777 123 456.").nullable().default(null),
    city: optText(80),
    address: optText(200),
    source: z.enum(["web", "sreality", "idnes", "phone", "referral", "walk_in", "import"]).default("phone"),
    gdprBasis: z.enum(["contract", "legal_obligation", "consent", "legitimate_interest"]).default("legitimate_interest"),
    note: optText(4000),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "person" && !v.lastName) ctx.addIssue({ code: "custom", path: ["lastName"], message: "Vyplňte příjmení." });
    if (v.kind === "company" && !v.companyName) ctx.addIssue({ code: "custom", path: ["companyName"], message: "Vyplňte název firmy." });
    if (!v.email && !v.phone) ctx.addIssue({ code: "custom", path: ["email"], message: "Vyplňte e-mail nebo telefon." });
  });
export type ContactInput = z.infer<typeof contactSchema>;

export async function createContact(db: AppDb, user: SessionUser, input: ContactInput) {
  const [row] = await db.insert(contacts).values({ ...input, ownerUserId: user.role === "assistant" ? null : user.id }).returning({ id: contacts.id });
  if (!row) throw new Error("Kontakt se nepodařilo uložit.");
  await writeAudit(db, { userId: user.id, action: "contact.create", entity: "contacts", entityId: row.id });
  return row;
}

export async function updateContact(db: AppDb, user: SessionUser, id: string, input: ContactInput, ownerUserId?: string | null) {
  await assertContactWrite(db, user, id);
  const [before] = await db.select().from(contacts).where(eq(contacts.id, id)).limit(1);
  if (!before) throw new NotFoundError();
  if (before.anonymizedAt) throw new ForbiddenError("Anonymizovaný kontakt nejde upravit.");
  const patch: Partial<typeof contacts.$inferInsert> = { ...input };
  if (ownerUserId !== undefined && ownerUserId !== before.ownerUserId) {
    if (!isStaffAll(user)) throw new ForbiddenError("Vlastníka kontaktu mění administrátor nebo asistentka.");
    patch.ownerUserId = ownerUserId;
  }
  const diff = diffOf(before as Record<string, unknown>, patch as Record<string, unknown>);
  await db.update(contacts).set(patch).where(eq(contacts.id, id));
  await writeAudit(db, { userId: user.id, action: "contact.update", entity: "contacts", entityId: id, diff });
}

export const activitySchema = z.object({
  type: z.enum(ACTIVITY_TYPES),
  body: z.string().trim().min(2, "Napište aspoň pár slov.").max(4000),
});

export async function addActivity(db: AppDb, user: SessionUser, contactId: string, input: z.infer<typeof activitySchema>) {
  await assertContactRead(db, user, contactId);
  await db.insert(activities).values({ ...input, userId: user.id, contactId });
}

export async function setMarketingConsent(db: AppDb, user: SessionUser, contactId: string, on: boolean) {
  await assertContactWrite(db, user, contactId);
  await db.update(contacts).set({ marketingConsentAt: on ? sql`now()` : null }).where(eq(contacts.id, contactId));
  await writeAudit(db, { userId: user.id, action: on ? "contact.consent_on" : "contact.consent_off", entity: "contacts", entityId: contactId });
}

// ── Duplicity a sloučení ────────────────────────────────────────────────────
export async function findDuplicates(db: AppDb, user: SessionUser) {
  if (!isStaffAll(user)) throw new ForbiddenError("Duplicity slučuje administrátor nebo asistentka.");
  const rows = await db.select({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, companyName: contacts.companyName,
    email: contacts.email, phone: contacts.phone, createdAt: contacts.createdAt })
    .from(contacts).where(isNull(contacts.anonymizedAt)).orderBy(asc(contacts.createdAt));
  const groups = new Map<string, typeof rows>();
  const add = (key: string, r: (typeof rows)[number]) => {
    const g = groups.get(key) ?? [];
    if (!g.some((x) => x.id === r.id)) g.push(r);
    groups.set(key, g);
  };
  for (const r of rows) {
    if (r.email) add(`e:${r.email.toLowerCase()}`, r);
    const digits = r.phone?.replace(/\D/g, "").slice(-9);
    if (digits && digits.length === 9 && !/^0+$/.test(digits.slice(0, 3))) add(`p:${digits}`, r);
  }
  const seen = new Set<string>();
  const out: { reason: string; contacts: typeof rows }[] = [];
  for (const [key, g] of groups) {
    if (g.length < 2) continue;
    const sig = g.map((x) => x.id).sort().join(",");
    if (seen.has(sig)) continue;
    seen.add(sig);
    out.push({ reason: key.startsWith("e:") ? "stejný e-mail" : "stejný telefon", contacts: g });
  }
  return out;
}

/** Sloučí `dropId` do `keepId`: převede všechny vazby, doplní prázdná pole a smaže duplicitu. */
export async function mergeContacts(db: AppDb, user: SessionUser, keepId: string, dropId: string) {
  if (!isStaffAll(user)) throw new ForbiddenError("Duplicity slučuje administrátor nebo asistentka.");
  if (keepId === dropId) throw new Error("Vyberte dva různé kontakty.");
  await db.transaction(async (tx) => {
    const [keep] = await tx.select().from(contacts).where(eq(contacts.id, keepId)).for("update");
    const [drop] = await tx.select().from(contacts).where(eq(contacts.id, dropId)).for("update");
    if (!keep || !drop) throw new NotFoundError("Kontakt neexistuje.");
    await tx.update(properties).set({ ownerContactId: keepId }).where(eq(properties.ownerContactId, dropId));
    await tx.update(demands).set({ contactId: keepId }).where(eq(demands.contactId, dropId));
    await tx.update(inquiries).set({ contactId: keepId }).where(eq(inquiries.contactId, dropId));
    await tx.update(deals).set({ sellerContactId: keepId }).where(eq(deals.sellerContactId, dropId));
    await tx.update(deals).set({ buyerContactId: keepId }).where(eq(deals.buyerContactId, dropId));
    await tx.update(tasks).set({ contactId: keepId }).where(eq(tasks.contactId, dropId));
    await tx.update(activities).set({ contactId: keepId }).where(eq(activities.contactId, dropId));
    await tx.update(contractParties).set({ contactId: keepId }).where(eq(contractParties.contactId, dropId));
    await tx.update(documents).set({ contactId: keepId }).where(eq(documents.contactId, dropId));
    await tx.update(amlChecks).set({ contactId: keepId }).where(eq(amlChecks.contactId, dropId));
    // Účast na události: primární klíč (událost, kontakt) – duplicitní účast zahodíme.
    const keepEvents = await tx.select({ id: eventAttendees.eventId }).from(eventAttendees).where(eq(eventAttendees.contactId, keepId));
    if (keepEvents.length) {
      await tx.delete(eventAttendees).where(and(eq(eventAttendees.contactId, dropId), inArray(eventAttendees.eventId, keepEvents.map((e) => e.id))));
    }
    await tx.update(eventAttendees).set({ contactId: keepId }).where(eq(eventAttendees.contactId, dropId));
    const fill: Partial<typeof contacts.$inferInsert> = {};
    for (const k of ["firstName", "lastName", "companyName", "companyIdNo", "email", "phone", "address", "birthDate", "city", "ownerUserId"] as const) {
      if (keep[k] === null && drop[k] !== null) Object.assign(fill, { [k]: drop[k] });
    }
    if (!keep.marketingConsentAt && drop.marketingConsentAt) fill.marketingConsentAt = drop.marketingConsentAt;
    if (drop.note) fill.note = [keep.note, drop.note].filter(Boolean).join("\n\n");
    if (Object.keys(fill).length) await tx.update(contacts).set(fill).where(eq(contacts.id, keepId));
    await tx.delete(contacts).where(eq(contacts.id, dropId));
    await writeAudit(tx, { userId: user.id, action: "contact.merge", entity: "contacts", entityId: keepId, diff: { merged: dropId, fill: Object.keys(fill) } });
  });
}

export async function ownerOptions(db: AppDb) {
  return db.select({ id: appUsers.id, first: appUsers.firstName, last: appUsers.lastName })
    .from(appUsers).where(and(eq(appUsers.active, true), inArray(appUsers.role, ["broker", "admin"]))).orderBy(asc(appUsers.lastName));
}

/** Krátký výběr kontaktů pro formuláře (majitel nabídky apod.), jen viditelné. */
export async function searchContacts(db: AppDb, user: SessionUser, q: string) {
  const like = `%${q}%`;
  return db.select({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, companyName: contacts.companyName, email: contacts.email })
    .from(contacts)
    .where(and(contactReadWhere(user), isNull(contacts.anonymizedAt), or(ilike(contacts.lastName, like), ilike(contacts.firstName, like), ilike(contacts.companyName, like), ilike(contacts.email, like))))
    .limit(10);
}
