import "server-only";
import { and, eq, gte, inArray, max, or } from "drizzle-orm";
import type { AppDb } from "@/server/db/client";
import {
  activities, amlChecks, calendarEvents, contacts, contractParties, contracts, deals, demands, documents, eventAttendees, inquiries, savedSearches,
} from "@/server/db/generated/schema";
import { writeAudit } from "@/server/audit";
import { assertContactWrite } from "@/server/auth/permissions";
import { ForbiddenError, NotFoundError, type SessionUser } from "@/server/auth/types";
import { pragueDateKey } from "@/lib/time";
import { ConstraintError } from "./properties";

/**
 * Export osobních údajů kontaktu (čl. 15 a 20 GDPR) jako strojově čitelný JSON.
 * Smí admin, asistentka a makléř, který kontakt spravuje. Každý export jde do auditu.
 */
export async function exportContact(db: AppDb, user: SessionUser, contactId: string) {
  await assertContactWrite(db, user, contactId);
  const [c] = await db.select().from(contacts).where(eq(contacts.id, contactId));
  if (!c) throw new NotFoundError();
  const [acts, inqs, dems, evs, dls, ctrs, docs, searches] = await Promise.all([
    db.select({ type: activities.type, body: activities.body, createdAt: activities.createdAt }).from(activities).where(eq(activities.contactId, contactId)),
    db.select({ kind: inquiries.kind, source: inquiries.source, message: inquiries.message, status: inquiries.status, createdAt: inquiries.createdAt }).from(inquiries).where(eq(inquiries.contactId, contactId)),
    db.select().from(demands).where(eq(demands.contactId, contactId)),
    db.select({ type: calendarEvents.type, title: calendarEvents.title, startsAt: calendarEvents.startsAt, status: calendarEvents.status })
      .from(eventAttendees).innerJoin(calendarEvents, eq(calendarEvents.id, eventAttendees.eventId)).where(eq(eventAttendees.contactId, contactId)),
    db.select({ id: deals.id, stage: deals.stage, createdAt: deals.createdAt }).from(deals).where(or(eq(deals.sellerContactId, contactId), eq(deals.buyerContactId, contactId))),
    db.select({ number: contracts.number, status: contracts.status, signedAt: contracts.signedAt, role: contractParties.role })
      .from(contractParties).innerJoin(contracts, eq(contracts.id, contractParties.contractId)).where(eq(contractParties.contactId, contactId)),
    db.select({ kind: documents.kind, name: documents.name, createdAt: documents.createdAt, validUntil: documents.validUntil }).from(documents).where(eq(documents.contactId, contactId)),
    c.email ? db.select({ filters: savedSearches.filters, frequency: savedSearches.frequency, confirmedAt: savedSearches.confirmedAt, createdAt: savedSearches.createdAt })
      .from(savedSearches).where(eq(savedSearches.email, c.email)) : Promise.resolve([]),
  ]);
  await writeAudit(db, { userId: user.id, action: "gdpr.export", entity: "contacts", entityId: contactId });
  return {
    exportedAt: new Date().toISOString(),
    note: "Export osobních údajů. AML záznamy a čísla dokladů se exportují jen na žádost přes správce.",
    contact: {
      kind: c.kind, firstName: c.firstName, lastName: c.lastName, companyName: c.companyName, companyIdNo: c.companyIdNo,
      email: c.email, phone: c.phone, address: c.address, city: c.city, birthDate: c.birthDate, source: c.source,
      gdprBasis: c.gdprBasis, marketingConsentAt: c.marketingConsentAt, note: c.note, createdAt: c.createdAt,
    },
    activities: acts, inquiries: inqs, demands: dems, events: evs, deals: dls, contracts: ctrs, documents: docs, savedSearches: searches,
  };
}

/** Co musí zůstat kvůli zákonu: AML do konce retence, podepsané smlouvy (a jejich strany). */
export async function legalHolds(db: AppDb, contactId: string) {
  const today = pragueDateKey(new Date());
  const [[aml], signed] = await Promise.all([
    db.select({ until: max(amlChecks.retainUntil) }).from(amlChecks).where(and(eq(amlChecks.contactId, contactId), gte(amlChecks.retainUntil, today))),
    db.select({ number: contracts.number }).from(contractParties).innerJoin(contracts, eq(contracts.id, contractParties.contractId))
      .where(and(eq(contractParties.contactId, contactId), eq(contracts.status, "signed"))),
  ]);
  return { amlUntil: aml?.until ?? null, signedContracts: signed.map((s) => s.number) };
}

const REDACTED = "[anonymizováno]";

/**
 * Anonymizace (čl. 17). Jen admin. Smaže kontaktní údaje, poznámky, požadavky, souhlasy
 * a texty komunikace. Pokud zákon vyžaduje uchování (AML, podepsaná smlouva), zůstane
 * jméno a dotčené záznamy s datem, do kdy se drží; vše ostatní zmizí.
 */
export async function anonymizeContact(db: AppDb, user: SessionUser, contactId: string) {
  if (user.role !== "admin") throw new ForbiddenError("Anonymizovat může jen administrátor.");
  const [c] = await db.select().from(contacts).where(eq(contacts.id, contactId));
  if (!c) throw new NotFoundError("Kontakt neexistuje.");
  if (c.anonymizedAt) throw new ConstraintError("Kontakt už je anonymizovaný.");
  const holds = await legalHolds(db, contactId);
  const keepIdentity = Boolean(holds.amlUntil || holds.signedContracts.length);
  const now = new Date().toISOString();

  await db.transaction(async (tx) => {
    await tx.update(contacts).set({
      firstName: keepIdentity ? c.firstName : "Anonymizovaný",
      lastName: keepIdentity ? c.lastName : "kontakt",
      companyName: keepIdentity ? c.companyName : null,
      companyIdNo: keepIdentity ? c.companyIdNo : null,
      email: null, phone: null, address: keepIdentity ? c.address : null, birthDate: keepIdentity ? c.birthDate : null, city: null,
      note: keepIdentity ? `Uchováno kvůli zákonné povinnosti${holds.amlUntil ? ` (AML do ${holds.amlUntil})` : ""}${holds.signedContracts.length ? `; smlouvy ${holds.signedContracts.join(", ")}` : ""}.` : null,
      marketingConsentAt: null, ownerUserId: c.ownerUserId, anonymizedAt: now,
    }).where(eq(contacts.id, contactId));
    await tx.update(activities).set({ body: REDACTED }).where(eq(activities.contactId, contactId));
    await tx.update(inquiries).set({ message: REDACTED }).where(eq(inquiries.contactId, contactId));
    await tx.delete(demands).where(eq(demands.contactId, contactId));
    if (c.email) await tx.delete(savedSearches).where(eq(savedSearches.email, c.email));
    if (!holds.amlUntil) {
      const ids = await tx.select({ id: documents.id }).from(documents).where(and(eq(documents.contactId, contactId), inArray(documents.kind, ["id_copy"])));
      if (ids.length) await tx.delete(documents).where(inArray(documents.id, ids.map((d) => d.id)));
    }
    await writeAudit(tx, {
      userId: user.id, action: "gdpr.anonymize", entity: "contacts", entityId: contactId,
      diff: { keptForLaw: keepIdentity, amlUntil: holds.amlUntil, signedContracts: holds.signedContracts },
    });
  });
  return { keptForLaw: keepIdentity, ...holds };
}
