import { and, asc, desc, eq, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { AppDb } from "@/server/db/client";
import { activities, appUsers, contacts, inquiries, properties, tasks } from "@/server/db/generated/schema";
import { queueEmail } from "@/server/email/outbox";
import { writeAudit } from "@/server/audit";
import { assertInquiryWrite, inquiryReadWhere, isStaffAll } from "@/server/auth/permissions";
import { ForbiddenError, NotFoundError, type SessionUser } from "@/server/auth/types";
import { insertEvent } from "./events";

export const INQUIRY_STATUSES = ["new", "contacted", "viewing", "negotiating", "won", "lost"] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];
export const inquiryStatusLabel: Record<InquiryStatus, string> = {
  new: "Nová",
  contacted: "Kontaktováno",
  viewing: "Prohlídka",
  negotiating: "Jednání",
  won: "Vyhráno",
  lost: "Ztraceno",
};
export const inquiryKindLabel: Record<string, string> = {
  property_question: "Dotaz k nabídce",
  viewing_request: "Žádost o prohlídku",
  valuation: "Odhad ceny",
  sell_request: "Chce prodat",
  contact: "Obecný kontakt",
};
export const sourceLabel: Record<string, string> = {
  web: "Web", sreality: "Sreality", idnes: "iDNES", phone: "Telefon", walk_in: "Osobně", referral: "Doporučení", import: "Import",
};

export type InquiryListFilters = { q?: string; status?: string; assigned?: string; kind?: string };

export async function listInquiries(db: AppDb, user: SessionUser, f: InquiryListFilters) {
  const where: SQL[] = [inquiryReadWhere(user)];
  if (f.status && (INQUIRY_STATUSES as readonly string[]).includes(f.status)) where.push(eq(inquiries.status, f.status));
  if (f.kind && f.kind in inquiryKindLabel) where.push(eq(inquiries.kind, f.kind));
  if (f.assigned === "ja") where.push(eq(inquiries.assignedTo, user.id));
  else if (f.assigned === "nikdo") where.push(isNull(inquiries.assignedTo));
  else if (f.assigned && /^[0-9a-f-]{36}$/.test(f.assigned)) where.push(eq(inquiries.assignedTo, f.assigned));
  if (f.q) {
    const q = `%${f.q}%`;
    where.push(or(ilike(contacts.lastName, q), ilike(contacts.firstName, q), ilike(contacts.email, q), ilike(properties.title, q), ilike(properties.refCode, q), ilike(inquiries.message, q)) ?? sql`true`);
  }
  const rows = await db
    .select({
      id: inquiries.id,
      kind: inquiries.kind,
      status: inquiries.status,
      source: inquiries.source,
      message: inquiries.message,
      createdAt: inquiries.createdAt,
      firstResponseAt: inquiries.firstResponseAt,
      assignedTo: inquiries.assignedTo,
      assigneeFirst: appUsers.firstName,
      assigneeLast: appUsers.lastName,
      contactId: contacts.id,
      contactFirst: contacts.firstName,
      contactLast: contacts.lastName,
      contactCompany: contacts.companyName,
      propertyId: properties.id,
      propertyTitle: properties.title,
      propertyRef: properties.refCode,
    })
    .from(inquiries)
    .innerJoin(contacts, eq(contacts.id, inquiries.contactId))
    .leftJoin(properties, eq(properties.id, inquiries.propertyId))
    .leftJoin(appUsers, eq(appUsers.id, inquiries.assignedTo))
    .where(and(...where))
    .orderBy(desc(inquiries.createdAt))
    .limit(300);
  return rows.map((r) => ({
    ...r,
    contactName: r.contactCompany ?? ([r.contactFirst, r.contactLast].filter(Boolean).join(" ") || "Bez jména"),
    assigneeName: r.assigneeFirst ? `${r.assigneeFirst} ${r.assigneeLast}` : null,
    canWrite: isStaffAll(user) || r.assignedTo === null || r.assignedTo === user.id,
  }));
}
export type InquiryRow = Awaited<ReturnType<typeof listInquiries>>[number];

export async function getInquiry(db: AppDb, user: SessionUser, id: string) {
  const [row] = await db.select({ id: inquiries.id }).from(inquiries).where(eq(inquiries.id, id)).limit(1);
  if (!row) throw new NotFoundError("Poptávka neexistuje.");
  const [visible] = await db
    .select({
      i: inquiries,
      contact: { id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, companyName: contacts.companyName, email: contacts.email, phone: contacts.phone, anonymizedAt: contacts.anonymizedAt, marketingConsentAt: contacts.marketingConsentAt },
      property: { id: properties.id, title: properties.title, refCode: properties.refCode, slug: properties.slug, brokerId: properties.brokerId },
    })
    .from(inquiries)
    .innerJoin(contacts, eq(contacts.id, inquiries.contactId))
    .leftJoin(properties, eq(properties.id, inquiries.propertyId))
    .where(and(eq(inquiries.id, id), inquiryReadWhere(user)))
    .limit(1);
  if (!visible) throw new ForbiddenError("Tato poptávka patří jinému makléři.");
  return visible;
}

/** Makléř, který s nepřiřazenou poptávkou pracuje, si ji tím bere. */
function takeoverFor(user: SessionUser, assignedTo: string | null) {
  return user.role === "broker" && assignedTo === null ? { assignedTo: user.id } : {};
}

export async function moveInquiry(db: AppDb, user: SessionUser, id: string, status: InquiryStatus) {
  const i = await assertInquiryWrite(db, user, id);
  if (i.status === status) return;
  await db.transaction(async (tx) => {
    await tx.update(inquiries).set({
      status,
      ...takeoverFor(user, i.assignedTo),
      ...(i.firstResponseAt === null && status !== "new" ? { firstResponseAt: sql`now()` } : {}),
    }).where(eq(inquiries.id, id));
    await tx.insert(activities).values({ type: "status_change", userId: user.id, contactId: i.contactId, propertyId: i.propertyId,
      body: `Poptávka: ${inquiryStatusLabel[i.status as InquiryStatus]} → ${inquiryStatusLabel[status]}` });
    await writeAudit(tx, { userId: user.id, action: "inquiry.status", entity: "inquiries", entityId: id, diff: { status: { from: i.status, to: status } } });
  });
}

export async function assignInquiry(db: AppDb, user: SessionUser, id: string, to: string | null) {
  const i = await assertInquiryWrite(db, user, id);
  if (!isStaffAll(user) && to !== user.id) throw new ForbiddenError("Makléř si může poptávku jen vzít sám.");
  if (to) {
    const [u] = await db.select({ id: appUsers.id }).from(appUsers).where(and(eq(appUsers.id, to), eq(appUsers.active, true))).limit(1);
    if (!u) throw new NotFoundError("Uživatel neexistuje.");
  }
  await db.update(inquiries).set({ assignedTo: to }).where(eq(inquiries.id, id));
  await writeAudit(db, { userId: user.id, action: "inquiry.assign", entity: "inquiries", entityId: id, diff: { assignedTo: { from: i.assignedTo, to } } });
}

// ── Odpověď šablonou ────────────────────────────────────────────────────────
export const REPLY_TEMPLATES = [
  { key: "available", label: "Nabídka je aktuální", body: "Dobrý den,\n\nděkujeme za Váš zájem. Nabídka je stále aktuální. Rád/a Vám ukážu nemovitost osobně – navrhněte prosím termín, který Vám vyhovuje.\n\nS pozdravem" },
  { key: "viewing", label: "Návrh termínu prohlídky", body: "Dobrý den,\n\nmůžeme se domluvit na prohlídce. Navrhuji tyto termíny:\n- \n- \n\nDejte mi prosím vědět, který Vám vyhovuje.\n\nS pozdravem" },
  { key: "reserved", label: "Nabídka je rezervovaná", body: "Dobrý den,\n\nnemovitost je momentálně rezervovaná. Pokud chcete, pošlu Vám podobné nabídky nebo Vám dám vědět, kdyby se rezervace uvolnila.\n\nS pozdravem" },
  { key: "valuation", label: "Odhad ceny – domluva", body: "Dobrý den,\n\nděkujeme za zájem o odhad ceny. Ozvu se Vám telefonicky a domluvíme si krátkou schůzku na místě.\n\nS pozdravem" },
] as const;

export const replySchema = z.object({
  subject: z.string().trim().min(3, "Vyplňte předmět.").max(160),
  body: z.string().trim().min(10, "Zpráva je příliš krátká.").max(5000),
});

export async function replyToInquiry(db: AppDb, user: SessionUser, id: string, input: z.infer<typeof replySchema>) {
  const i = await assertInquiryWrite(db, user, id);
  const [c] = await db.select({ email: contacts.email, anonymizedAt: contacts.anonymizedAt }).from(contacts).where(eq(contacts.id, i.contactId)).limit(1);
  if (!c?.email || c.anonymizedAt) throw new ForbiddenError("Kontakt nemá e-mail, odpovězte telefonicky.");
  const signature = `${user.firstName} ${user.lastName}\nDvorek & Klíč Reality`;
  await db.transaction(async (tx) => {
    await queueEmail(tx, c.email!, "inquiry_reply", input.subject, `${input.body}\n\n${signature}`);
    await tx.insert(activities).values({ type: "email", userId: user.id, contactId: i.contactId, propertyId: i.propertyId, body: `${input.subject}\n\n${input.body}` });
    const patch = {
      ...takeoverFor(user, i.assignedTo),
      ...(i.firstResponseAt === null ? { firstResponseAt: sql`now()` } : {}),
      ...(i.status === "new" ? { status: "contacted" } : {}),
    };
    if (Object.keys(patch).length) await tx.update(inquiries).set(patch).where(eq(inquiries.id, id));
    await writeAudit(tx, { userId: user.id, action: "inquiry.reply", entity: "inquiries", entityId: id });
  });
}

// ── Z poptávky jedním klikem: prohlídka / úkol ─────────────────────────────
export const viewingSchema = z.object({
  startsAt: z.iso.datetime({ offset: true, error: "Vyberte datum a čas." }),
  minutes: z.coerce.number().int().min(15).max(240).default(45),
  allowCollision: z.boolean().default(false),
});

export async function viewingFromInquiry(db: AppDb, user: SessionUser, id: string, input: z.infer<typeof viewingSchema>) {
  const i = await assertInquiryWrite(db, user, id);
  const [p] = i.propertyId ? await db.select({ title: properties.title, city: properties.city, street: properties.street, houseNo: properties.houseNo, brokerId: properties.brokerId })
    .from(properties).where(eq(properties.id, i.propertyId)).limit(1) : [];
  const brokerId = user.role === "broker" ? user.id : (i.assignedTo ?? p?.brokerId ?? user.id);
  if (user.role === "broker" && i.assignedTo && i.assignedTo !== user.id) throw new ForbiddenError();
  const [c] = await db.select({ first: contacts.firstName, last: contacts.lastName }).from(contacts).where(eq(contacts.id, i.contactId)).limit(1);
  const start = new Date(input.startsAt);
  const ev = await insertEvent(db, {
    type: "viewing",
    title: `Prohlídka: ${p?.title ?? "bez nabídky"} – ${[c?.first, c?.last].filter(Boolean).join(" ")}`,
    brokerId,
    startsAt: start.toISOString(),
    endsAt: new Date(start.getTime() + input.minutes * 60_000).toISOString(),
    propertyId: i.propertyId,
    location: p ? [p.street, p.houseNo, p.city].filter(Boolean).join(" ") : null,
    contactIds: [i.contactId],
    allowCollision: input.allowCollision,
  });
  await db.update(inquiries).set({
    status: "viewing",
    assignedTo: brokerId,
    ...(i.firstResponseAt === null ? { firstResponseAt: sql`now()` } : {}),
  }).where(eq(inquiries.id, id));
  await writeAudit(db, { userId: user.id, action: "inquiry.viewing", entity: "inquiries", entityId: id, diff: { eventId: ev.id } });
  return ev;
}

export const taskSchema = z.object({
  title: z.string().trim().min(3, "Vyplňte název úkolu.").max(200),
  dueAt: z.iso.datetime({ offset: true }).nullable(),
  priority: z.enum(["low", "normal", "high"]).default("normal"),
});

export async function taskFromInquiry(db: AppDb, user: SessionUser, id: string, input: z.infer<typeof taskSchema>) {
  const i = await assertInquiryWrite(db, user, id);
  const assignee = i.assignedTo ?? user.id;
  const [row] = await db.insert(tasks).values({
    title: input.title, dueAt: input.dueAt, priority: input.priority, assigneeId: assignee, createdBy: user.id,
    contactId: i.contactId, propertyId: i.propertyId,
  }).returning({ id: tasks.id });
  if (i.assignedTo === null && user.role === "broker") await db.update(inquiries).set({ assignedTo: user.id }).where(eq(inquiries.id, id));
  return row;
}

export async function assigneeOptions(db: AppDb) {
  return db.select({ id: appUsers.id, first: appUsers.firstName, last: appUsers.lastName, role: appUsers.role })
    .from(appUsers).where(eq(appUsers.active, true)).orderBy(asc(appUsers.lastName));
}

/** Medián doby první odpovědi (minuty) za posledních 30 dní, v rozsahu viditelném uživateli. */
export async function medianFirstResponse(db: AppDb, user: SessionUser): Promise<number | null> {
  const [r] = await db
    .select({ m: sql<number | null>`percentile_cont(0.5) within group (order by extract(epoch from (${inquiries.firstResponseAt} - ${inquiries.createdAt})) / 60)` })
    .from(inquiries)
    .where(and(inquiryReadWhere(user), sql`${inquiries.firstResponseAt} is not null`, sql`${inquiries.createdAt} > now() - interval '30 days'`));
  return r?.m === null || r?.m === undefined ? null : Math.round(Number(r.m));
}
