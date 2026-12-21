import { describe, expect, it } from "vitest";
import { and, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { amlChecks, appUsers, auditLog, contacts, deals, inquiries, portalPublications, portals, properties, settings } from "@/server/db/generated/schema";
import type { Role, SessionUser } from "@/server/auth/types";
import { ForbiddenError } from "@/server/auth/types";
import { ConstraintError } from "@/server/admin/properties";
import { portalAction, publicationMatrix } from "@/server/admin/portals";
import { mockPortal } from "@/integrations/portals/mock";
import { PortalError, type PortalProvider } from "@/integrations/portals";
import { ownerReportData, signReportToken, verifyReportToken } from "@/server/reports/owner-report";
import { createAmlCheck, dealsMissingAml, getAmlCheck, listAml, maskDocNumber } from "@/server/admin/aml";
import { anonymizeContact, exportContact, legalHolds } from "@/server/admin/gdpr";
import { listAudit, saveAml, setUserActive, setUserRole } from "@/server/admin/settings";
import { pragueDateKey } from "@/lib/time";

async function usersByRole(role: Role): Promise<SessionUser[]> {
  const db = await getDb();
  const rows = await db.select().from(appUsers).where(and(eq(appUsers.role, role), eq(appUsers.active, true)));
  return rows.map((u) => ({ id: u.id, role, firstName: u.firstName, lastName: u.lastName, email: u.email }));
}

describe("publikace na portály", () => {
  it("chyba portálu se uloží srozumitelně, oprava ji přepíše; cizí makléř nesmí", async () => {
    const db = await getDb();
    const [a, b] = await usersByRole("broker");
    const [p] = await db.select({ id: properties.id }).from(properties).where(and(eq(properties.brokerId, a!.id), eq(properties.status, "published"))).limit(1);
    const failing: PortalProvider = {
      ...mockPortal("sreality"),
      publish: async () => { throw new PortalError(415, "Fotka 2 je menší než 480 × 360 px."); },
    };
    await expect(portalAction(db, b!, p!.id, "realitymix", "publish")).rejects.toBeInstanceOf(ForbiddenError);
    await db.delete(portalPublications).where(and(eq(portalPublications.propertyId, p!.id),
      eq(portalPublications.portalId, sql`(select id from portals where code = 'realitymix')`)));

    await expect(portalAction(db, a!, p!.id, "realitymix", "publish", failing)).rejects.toThrow(/480 × 360/);
    const [portal] = await db.select().from(portals).where(eq(portals.code, "realitymix"));
    let [pub] = await db.select().from(portalPublications).where(and(eq(portalPublications.propertyId, p!.id), eq(portalPublications.portalId, portal!.id)));
    expect(pub?.status).toBe("error");
    expect(pub?.lastError).toContain("480 × 360");
    const matrix = await publicationMatrix(db, a!, true, true);
    expect(matrix.rows.some((r) => r.id === p!.id)).toBe(true);

    await portalAction(db, a!, p!.id, "realitymix", "publish", mockPortal("realitymix"));
    [pub] = await db.select().from(portalPublications).where(and(eq(portalPublications.propertyId, p!.id), eq(portalPublications.portalId, portal!.id)));
    expect(pub?.status).toBe("published");
    expect(pub?.lastError).toBeNull();
    expect(pub?.externalUrl).toMatch(/^https:\/\/realitymix\.portal\.example\//);

    await portalAction(db, a!, p!.id, "realitymix", "withdraw", mockPortal("realitymix"));
    [pub] = await db.select().from(portalPublications).where(eq(portalPublications.id, pub!.id));
    expect(pub?.status).toBe("withdrawn");
    await expect(portalAction(db, a!, p!.id, "own_web", "publish")).rejects.toBeInstanceOf(ConstraintError);
  });
});

describe("report pro majitele", () => {
  it("podpis odkazu odhalí úpravu i vypršení", () => {
    const now = Date.now();
    const token = signReportToken({ p: "00000000-0000-4000-8000-000000000001", f: "2026-11-21", t: "2026-12-20", e: now + 60_000, r: "Ponechat cenu." });
    expect(verifyReportToken(token, now)?.r).toBe("Ponechat cenu.");
    expect(verifyReportToken(token, now + 120_000)).toBeNull();
    const [body, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ p: "00000000-0000-4000-8000-000000000001", f: "2026-01-01", t: "2026-12-20", e: now + 9e9, r: "" })).toString("base64url");
    expect(verifyReportToken(`${forged}.${sig}`, now)).toBeNull();
    expect(verifyReportToken(`${body}.x${sig!.slice(1)}`, now)).toBeNull();
    expect(verifyReportToken("nesmysl", now)).toBeNull();
  });

  it("data reportu neobsahují jména, kontakty ani adresu", async () => {
    const db = await getDb();
    const [row] = await db.select({ id: inquiries.propertyId }).from(inquiries)
      .where(sql`${inquiries.propertyId} is not null`).groupBy(inquiries.propertyId).orderBy(desc(sql`count(*)`)).limit(1);
    const data = await ownerReportData(db, { propertyId: row!.id!, from: "2026-11-21", to: "2026-12-20" });
    expect(data).not.toBeNull();
    expect(data!.totals.views).toBeGreaterThan(0);
    const json = JSON.stringify(data);
    for (const k of ["street", "houseNo", "lat", "lng", "ownerContactId", "email", "contactId", "firstName", "lastName"]) expect(json).not.toContain(`"${k}"`);
    const people = await db.select({ email: contacts.email, last: contacts.lastName }).from(inquiries)
      .innerJoin(contacts, eq(contacts.id, inquiries.contactId)).where(eq(inquiries.propertyId, row!.id!));
    for (const p of people) {
      if (p.email) expect(json).not.toContain(p.email);
    }
  });
});

describe("AML", () => {
  it("asistentka nemá přístup, makléř jen ke svým; zobrazení detailu jde do auditu", async () => {
    const db = await getDb();
    const [admin] = await usersByRole("admin");
    const [assistant] = await usersByRole("assistant");
    const brokers = await usersByRole("broker");
    await expect(listAml(db, assistant!)).rejects.toBeInstanceOf(ForbiddenError);

    const all = await listAml(db, admin!);
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((r) => !/DEMO-\d{4,}/.test(r.docMasked))).toBe(true);
    const target = all[0]!;
    const [owner] = await db.select({ ownerUserId: contacts.ownerUserId }).from(contacts).where(eq(contacts.id, target.contactId));
    const stranger = brokers.find((b) => b.id !== owner?.ownerUserId)!;
    await expect(getAmlCheck(db, stranger, target.id)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(getAmlCheck(db, assistant!, target.id)).rejects.toBeInstanceOf(ForbiddenError);
    expect((await listAml(db, stranger)).some((r) => r.id === target.id)).toBe(false);

    const full = await getAmlCheck(db, admin!, target.id);
    expect(full.idDocNumber).toMatch(/^DEMO-/);
    const [log] = await db.select().from(auditLog).where(and(eq(auditLog.action, "aml.view"), eq(auditLog.entityId, target.id))).orderBy(desc(auditLog.createdAt)).limit(1);
    expect(log?.userId).toBe(admin!.id);
    expect(maskDocNumber("AB123456")).toBe("•••••456");
  });

  it("nová kontrola: retence z nastavení, PEP zvedne riziko, makléř jen u svého kontaktu, obchod zmizí z upozornění", async () => {
    const db = await getDb();
    const [admin] = await usersByRole("admin");
    const brokers = await usersByRole("broker");
    const missing = await dealsMissingAml(db, admin!);
    expect(Array.isArray(missing)).toBe(true);
    // Obchod nad prahem bez kontroly: pokud v seedu žádný není, vyrobíme ho zvýšením ceny.
    let deal: (typeof missing)[number] | undefined = missing[0];
    if (!deal) {
      const [d] = await db.select().from(deals).where(and(inArray(deals.stage, ["reservation", "purchase_contract"]), sql`deals.buyer_contact_id is not null`,
        sql`not exists (select 1 from aml_checks x where x.deal_id = deals.id or x.contact_id in (deals.buyer_contact_id, deals.seller_contact_id))`)).limit(1);
      await db.update(deals).set({ priceAgreedCzk: 9_000_000 }).where(eq(deals.id, d!.id));
      deal = (await dealsMissingAml(db, admin!)).find((x) => x.id === d!.id);
    }
    expect(deal).toBeTruthy();
    const [d] = await db.select().from(deals).where(eq(deals.id, deal!.id));
    const contactId = (d!.buyerContactId ?? d!.sellerContactId)!;
    const [c] = await db.select({ ownerUserId: contacts.ownerUserId }).from(contacts).where(eq(contacts.id, contactId));
    const stranger = brokers.find((b) => b.id !== c?.ownerUserId)!;
    const input = { contactId, dealId: d!.id, idDocType: "passport" as const, idDocNumber: "x1234567", idDocValidUntil: null, isPep: true, sanctionsChecked: true, risk: "low" as const };
    await expect(createAmlCheck(db, stranger, input)).rejects.toBeInstanceOf(ForbiddenError);

    await db.update(settings).set({ value: { retentionYears: 5 } }).where(eq(settings.key, "aml"));
    const id = await createAmlCheck(db, admin!, input);
    const [row] = await db.select().from(amlChecks).where(eq(amlChecks.id, id));
    expect(row!.risk).toBe("medium");
    expect(row!.idDocNumber).toBe("X1234567");
    expect(Number(row!.retainUntil.slice(0, 4)) - Number(pragueDateKey(new Date()).slice(0, 4))).toBe(5);
    expect((await dealsMissingAml(db, admin!)).some((x) => x.id === d!.id)).toBe(false);
    await db.update(settings).set({ value: { retentionYears: 10 } }).where(eq(settings.key, "aml"));
  });
});

describe("GDPR", () => {
  it("export jen pro správce kontaktu, anonymizace jen admin; zákonná data zůstanou", async () => {
    const db = await getDb();
    const [admin] = await usersByRole("admin");
    const brokers = await usersByRole("broker");
    const [free] = await db.select().from(contacts).where(and(isNull(contacts.anonymizedAt), sql`contacts.email is not null`, sql`contacts.owner_user_id is not null`,
      sql`not exists (select 1 from aml_checks x where x.contact_id = contacts.id)`,
      sql`not exists (select 1 from contract_parties cp join contracts k on k.id = cp.contract_id where cp.contact_id = contacts.id and k.status = 'signed')`)).limit(1);
    const owner = brokers.find((b) => b.id === free!.ownerUserId)!;
    const stranger = brokers.find((b) => b.id !== free!.ownerUserId)!;

    await expect(exportContact(db, stranger, free!.id)).rejects.toBeInstanceOf(ForbiddenError);
    const exp = await exportContact(db, owner, free!.id);
    expect(exp.contact.email).toBe(free!.email);
    await expect(anonymizeContact(db, owner, free!.id)).rejects.toBeInstanceOf(ForbiddenError);

    const r = await anonymizeContact(db, admin!, free!.id);
    expect(r.keptForLaw).toBe(false);
    const [after] = await db.select().from(contacts).where(eq(contacts.id, free!.id));
    expect(after!.email).toBeNull();
    expect(after!.phone).toBeNull();
    expect(after!.lastName).not.toBe(free!.lastName);
    expect(after!.anonymizedAt).not.toBeNull();
    const msgs = await db.select({ m: inquiries.message }).from(inquiries).where(eq(inquiries.contactId, free!.id));
    expect(msgs.every((m) => m.m === null || m.m === "[anonymizováno]")).toBe(true);
    await expect(anonymizeContact(db, admin!, free!.id)).rejects.toBeInstanceOf(ConstraintError);

    const [held] = await db.select({ id: amlChecks.contactId }).from(amlChecks).innerJoin(contacts, eq(contacts.id, amlChecks.contactId))
      .where(and(isNull(contacts.anonymizedAt), sql`aml_checks.retain_until >= current_date`)).limit(1);
    const [before] = await db.select().from(contacts).where(eq(contacts.id, held!.id));
    expect((await legalHolds(db, held!.id)).amlUntil).toBeTruthy();
    const r2 = await anonymizeContact(db, admin!, held!.id);
    expect(r2.keptForLaw).toBe(true);
    const [kept] = await db.select().from(contacts).where(eq(contacts.id, held!.id));
    expect(kept!.lastName).toBe(before!.lastName);
    expect(kept!.email).toBeNull();
    expect(await db.select().from(amlChecks).where(eq(amlChecks.contactId, held!.id))).not.toHaveLength(0);
  });
});

describe("nastavení a audit", () => {
  it("jen admin; sebe ani posledního admina nejde odebrat", async () => {
    const db = await getDb();
    const [admin] = await usersByRole("admin");
    const [broker] = await usersByRole("broker");
    const [assistant] = await usersByRole("assistant");
    await expect(saveAml(db, broker!, { thresholdEur: 1, rentMonthlyEur: 1, eurCzk: 25, retentionYears: 5 })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(listAudit(db, assistant!, {})).rejects.toBeInstanceOf(ForbiddenError);
    await expect(setUserRole(db, admin!, admin!.id, "broker")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(setUserActive(db, admin!, admin!.id, false)).rejects.toBeInstanceOf(ForbiddenError);

    await setUserRole(db, admin!, broker!.id, "admin");
    const asAdmin: SessionUser = { ...broker!, role: "admin" };
    await setUserRole(db, asAdmin, admin!.id, "broker");
    await expect(setUserRole(db, { ...admin!, role: "broker" }, broker!.id, "broker")).rejects.toBeInstanceOf(ForbiddenError);
    const others = await db.select({ id: appUsers.id }).from(appUsers).where(and(eq(appUsers.role, "admin"), ne(appUsers.id, broker!.id)));
    expect(others).toHaveLength(0);
    // broker je teď jediný admin – vrátit původní stav
    await setUserRole(db, asAdmin, admin!.id, "admin");
    await setUserRole(db, admin!, broker!.id, "broker");

    const log = await listAudit(db, admin!, { action: "user" });
    expect(log.rows.some((r) => r.a.action === "user.role")).toBe(true);
  });
});
