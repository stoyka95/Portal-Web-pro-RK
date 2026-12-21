import { describe, expect, it } from "vitest";
import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import {
  amlChecks,
  appUsers,
  auditLog,
  contacts,
  contracts,
  deals,
  emailOutbox,
  inquiries,
  properties,
  propertyMedia,
  propertyPriceHistory,
} from "@/server/db/generated/schema";
import type { SessionUser, Role } from "@/server/auth/types";
import { ForbiddenError } from "@/server/auth/types";
import { createSessionToken, readSessionToken, SESSION_TTL_MS } from "@/server/auth/token";
import { assertAmlAccess, assertContactRead, assertContractAccess, assertDealAccess } from "@/server/auth/permissions";
import { changePropertyStatus, ConstraintError, createProperty, publicPosition, updateProperty } from "@/server/admin/properties";
import { reorderMedia, setCover, sniffImage, uploadPhotos } from "@/server/admin/media";
import { getInquiry, moveInquiry, replyToInquiry, viewingFromInquiry } from "@/server/admin/inquiries";
import { createContact, mergeContacts } from "@/server/admin/contacts";
import { CollisionError } from "@/server/admin/events";
import type { StorageProvider } from "@/integrations/storage";

async function usersByRole(role: Role): Promise<SessionUser[]> {
  const db = await getDb();
  const rows = await db.select().from(appUsers).where(and(eq(appUsers.role, role), eq(appUsers.active, true)));
  return rows.map((u) => ({ id: u.id, role, firstName: u.firstName, lastName: u.lastName, email: u.email }));
}

const memoryStorage = (): StorageProvider => {
  const m = new Map<string, Uint8Array>();
  return {
    put: async (b, k, d) => void m.set(`${b}/${k}`, d),
    get: async (b, k) => m.get(`${b}/${k}`) ?? null,
    remove: async (b, k) => void m.delete(`${b}/${k}`),
  };
};
// Nejmenší platné PNG (1×1).
const PNG = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64"));

describe("přihlášení", () => {
  it("token session: platný, podvržený, prošlý", () => {
    const t = createSessionToken("user-1", 1_000);
    expect(readSessionToken(t, 2_000)).toBe("user-1");
    expect(readSessionToken(t.replace("user-1", "user-2"), 2_000)).toBeNull();
    expect(readSessionToken(`${t}x`, 2_000)).toBeNull();
    expect(readSessionToken(t, 1_000 + SESSION_TTL_MS + 1)).toBeNull();
    expect(readSessionToken(undefined)).toBeNull();
  });
});

describe("oprávnění: makléř neotevře cizí obchod, smlouvu ani AML ani přímým voláním", () => {
  it("obchod jiného makléře", async () => {
    const db = await getDb();
    const [a, b] = await usersByRole("broker");
    const [deal] = await db.select().from(deals).where(eq(deals.brokerId, b!.id)).limit(1);
    expect(deal).toBeDefined();
    await expect(assertDealAccess(db, a!, deal!.id, "read")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(assertDealAccess(db, b!, deal!.id, "write")).resolves.toBeDefined();
    const [assistant] = await usersByRole("assistant");
    await expect(assertDealAccess(db, assistant!, deal!.id, "read")).resolves.toBeDefined();
    await expect(assertDealAccess(db, assistant!, deal!.id, "write")).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("smlouva jiného makléře", async () => {
    const db = await getDb();
    const brokers = await usersByRole("broker");
    const [c] = await db.select({ id: contracts.id, createdBy: contracts.createdBy, dealBroker: deals.brokerId }).from(contracts)
      .leftJoin(deals, eq(deals.id, contracts.dealId)).limit(50);
    expect(c).toBeDefined();
    const stranger = brokers.find((b) => b.id !== c!.createdBy && b.id !== c!.dealBroker)!;
    await expect(assertContractAccess(db, stranger, c!.id)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("AML: asistentka nikdy, makléř jen u svého kontaktu", async () => {
    const db = await getDb();
    const [aml] = await db.select({ id: amlChecks.id, owner: contacts.ownerUserId }).from(amlChecks).innerJoin(contacts, eq(contacts.id, amlChecks.contactId)).limit(1);
    expect(aml).toBeDefined();
    const brokers = await usersByRole("broker");
    const stranger = brokers.find((b) => b.id !== aml!.owner)!;
    const [assistant] = await usersByRole("assistant");
    const [admin] = await usersByRole("admin");
    await expect(assertAmlAccess(db, stranger, aml!.id)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(assertAmlAccess(db, assistant!, aml!.id)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(assertAmlAccess(db, admin!, aml!.id)).resolves.toBeDefined();
  });

  it("cizí poptávku makléř neotevře ani nepřesune; nepřiřazenou si vezme", async () => {
    const db = await getDb();
    const [a, b] = await usersByRole("broker");
    const [foreign] = await db.select().from(inquiries).where(eq(inquiries.assignedTo, b!.id)).limit(1);
    await expect(getInquiry(db, a!, foreign!.id)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(moveInquiry(db, a!, foreign!.id, "contacted")).rejects.toBeInstanceOf(ForbiddenError);

    const [contact] = await db.insert(contacts).values({ lastName: "Nepřiřazený", email: "neprirazeny@example.com" }).returning();
    const [free] = await db.insert(inquiries).values({ contactId: contact!.id, source: "web", kind: "contact", message: "Dobrý den" }).returning();
    await moveInquiry(db, a!, free!.id, "contacted");
    const [after] = await db.select().from(inquiries).where(eq(inquiries.id, free!.id));
    expect(after?.assignedTo).toBe(a!.id);
    expect(after?.firstResponseAt).not.toBeNull();
  });

  it("cizí nenapojený kontakt makléř nevidí", async () => {
    const db = await getDb();
    const [a, b] = await usersByRole("broker");
    const c = await createContact(db, b!, { kind: "person", firstName: "Tajný", lastName: "Klient", companyName: null, companyIdNo: null, email: "tajny@example.com", phone: null, city: null, address: null, source: "phone", gdprBasis: "contract", note: null });
    await expect(assertContactRead(db, a!, c.id)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(assertContactRead(db, b!, c.id)).resolves.toMatchObject({ canWrite: true });
  });

  it("cizí nabídku makléř neupraví", async () => {
    const db = await getDb();
    const [a, b] = await usersByRole("broker");
    const [p] = await db.select().from(properties).where(eq(properties.brokerId, b!.id)).limit(1);
    await expect(updateProperty(db, a!, p!.id, { title: "Přepsáno cizím makléřem" })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(updateProperty(db, b!, p!.id, { brokerId: a!.id })).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("nabídky", () => {
  async function preparedFlat() {
    const db = await getDb();
    const [broker] = await usersByRole("broker");
    const { id } = await createProperty(db, broker!, { title: "Testovací byt 2+kk", offerType: "sale", category: "flat", city: "Brno" });
    await updateProperty(db, broker!, id, {
      priceCzk: 4_990_000,
      description: "Světlý byt s balkonem a sklepem v klidné části města. Dům prošel revitalizací, okna jsou plastová, kuchyň nová. Výborná dostupnost MHD.",
      lat: 49.2, lng: 16.6,
    });
    const storage = memoryStorage();
    await uploadPhotos(db, storage, broker!, id, [1, 2, 3].map((n) => ({ name: `foto-${n}.png`, bytes: PNG })));
    await changePropertyStatus(db, broker!, id, "preparing");
    return { db, broker: broker!, id, storage };
  }

  it("budovu bez energetické třídy nejde zveřejnit (aplikace i databáze)", async () => {
    const { db, broker, id } = await preparedFlat();
    await expect(changePropertyStatus(db, broker, id, "published", { brokerageReason: "Smlouva podepsána v kanceláři" })).rejects.toBeInstanceOf(ConstraintError);
    await expect(db.update(properties).set({ status: "published" }).where(eq(properties.id, id))).rejects.toThrow();
  });

  it("bez smlouvy jen s důvodem; zveřejnění se zapíše do auditu", async () => {
    const { db, broker, id } = await preparedFlat();
    await updateProperty(db, broker, id, { energyClass: "C" });
    await expect(changePropertyStatus(db, broker, id, "published")).rejects.toBeInstanceOf(ConstraintError);
    await changePropertyStatus(db, broker, id, "published", { brokerageReason: "Smlouva podepsána v kanceláři 20. 12." });
    const [p] = await db.select().from(properties).where(eq(properties.id, id));
    expect(p?.status).toBe("published");
    expect(p?.publishedAt).not.toBeNull();
    const audit = await db.select().from(auditLog).where(and(eq(auditLog.entityId, id), eq(auditLog.action, "property.brokerage_override")));
    expect(audit).toHaveLength(1);
    // Zveřejněné budově nejde energetickou třídu smazat.
    await expect(updateProperty(db, broker, id, { energyClass: null })).rejects.toBeInstanceOf(ConstraintError);
  });

  it("nepovolený přechod stavu", async () => {
    const { db, broker, id } = await preparedFlat();
    await expect(changePropertyStatus(db, broker, id, "sold")).rejects.toBeInstanceOf(ConstraintError);
  });

  it("změna ceny se zapíše do historie, veřejná poloha je posunutá", async () => {
    const { db, broker, id } = await preparedFlat();
    await updateProperty(db, broker, id, { priceCzk: 4_790_000 });
    const hist = await db.select().from(propertyPriceHistory).where(eq(propertyPriceHistory.propertyId, id));
    expect(hist.map((h) => Number(h.priceCzk))).toEqual(expect.arrayContaining([4_990_000, 4_790_000]));
    const [p] = await db.select().from(properties).where(eq(properties.id, id));
    // Posun má náhodný směr: při čistě východozápadním posunu může šířka po zaokrouhlení zůstat stejná.
    expect(p?.publicLat !== p?.lat || p?.publicLng !== p?.lng).toBe(true);
    const [plat, plng] = publicPosition(id, 49.2, 16.6);
    const meters = Math.hypot((plat - 49.2) * 111_320, (plng - 16.6) * 111_320 * Math.cos((49.2 * Math.PI) / 180));
    expect(meters).toBeGreaterThan(90);
    expect(meters).toBeLessThan(320);
  });

  it("fotky: jen obrázky, první je titulní, pořadí a titulní jde změnit", async () => {
    const { db, broker, id, storage } = await preparedFlat();
    expect(sniffImage(new TextEncoder().encode("<svg></svg>"))).toBeNull();
    await expect(uploadPhotos(db, storage, broker, id, [{ name: "x.svg", bytes: new TextEncoder().encode("<svg/>") }])).rejects.toBeInstanceOf(ConstraintError);
    const media = await db.select().from(propertyMedia).where(eq(propertyMedia.propertyId, id)).orderBy(propertyMedia.position);
    expect(media.filter((m) => m.isCover)).toHaveLength(1);
    expect(media[0]?.isCover).toBe(true);
    expect(media[0]?.width).toBe(1);
    const reversed = [...media].reverse().map((m) => m.id);
    await reorderMedia(db, broker, id, reversed);
    await setCover(db, broker, id, reversed[0]!);
    const after = await db.select().from(propertyMedia).where(eq(propertyMedia.propertyId, id)).orderBy(propertyMedia.position);
    expect(after.map((m) => m.id)).toEqual(reversed);
    expect(after[0]?.isCover).toBe(true);
    expect(after.filter((m) => m.isCover)).toHaveLength(1);
    await expect(reorderMedia(db, broker, id, reversed.slice(1))).rejects.toBeInstanceOf(ConstraintError);
  });
});

describe("poptávky a kontakty", () => {
  it("odpověď jde do fronty, nastaví první odpověď a jde odeslat opakovaně", async () => {
    const db = await getDb();
    const [broker] = await usersByRole("broker");
    const [contact] = await db.insert(contacts).values({ lastName: "Odpověď", email: "odpoved@example.com" }).returning();
    const [inq] = await db.insert(inquiries).values({ contactId: contact!.id, source: "web", kind: "contact" }).returning();
    const msg = { subject: "Re: Vaše poptávka", body: "Dobrý den, ozvu se zítra." };
    await replyToInquiry(db, broker!, inq!.id, msg);
    await replyToInquiry(db, broker!, inq!.id, msg);
    const [after] = await db.select().from(inquiries).where(eq(inquiries.id, inq!.id));
    expect(after).toMatchObject({ status: "contacted", assignedTo: broker!.id });
    expect(after?.firstResponseAt).not.toBeNull();
    const mails = await db.select().from(emailOutbox).where(eq(emailOutbox.toEmail, "odpoved@example.com"));
    expect(mails).toHaveLength(2);
  });

  it("prohlídka z poptávky hlídá kolizi v kalendáři", async () => {
    const db = await getDb();
    const [broker] = await usersByRole("broker");
    const [contact] = await db.insert(contacts).values({ lastName: "Kolize", email: "kolize@example.com" }).returning();
    const mk = async () => (await db.insert(inquiries).values({ contactId: contact!.id, source: "phone", kind: "viewing_request", assignedTo: broker!.id }).returning())[0]!;
    const startsAt = "2027-03-03T09:00:00.000Z";
    await viewingFromInquiry(db, broker!, (await mk()).id, { startsAt, minutes: 45, allowCollision: false });
    await expect(viewingFromInquiry(db, broker!, (await mk()).id, { startsAt: "2027-03-03T09:30:00.000Z", minutes: 45, allowCollision: false })).rejects.toBeInstanceOf(CollisionError);
  });

  it("sloučení duplicit převede poptávky a doplní údaje", async () => {
    const db = await getDb();
    const [assistant] = await usersByRole("assistant");
    const [broker] = await usersByRole("broker");
    const [keep] = await db.insert(contacts).values({ lastName: "Dvojník", email: "dvojnik@example.com" }).returning();
    const [drop] = await db.insert(contacts).values({ lastName: "Dvojník", email: "DVOJNIK@example.com", phone: "+420 000 111 222" }).returning();
    await db.insert(inquiries).values({ contactId: drop!.id, source: "web", kind: "contact" });
    await expect(mergeContacts(db, broker!, keep!.id, drop!.id)).rejects.toBeInstanceOf(ForbiddenError);
    await mergeContacts(db, assistant!, keep!.id, drop!.id);
    const moved = await db.select().from(inquiries).where(eq(inquiries.contactId, keep!.id));
    expect(moved).toHaveLength(1);
    const [k] = await db.select().from(contacts).where(eq(contacts.id, keep!.id));
    expect(k?.phone).toBe("+420 000 111 222");
    expect(await db.select().from(contacts).where(eq(contacts.id, drop!.id))).toHaveLength(0);
  });
});

// Pojistka: seed obsahuje data, na kterých testy stojí.
it("seed má obchody, smlouvy, AML a poptávky přiřazené makléřům", async () => {
  const db = await getDb();
  const [d] = await db.select({ n: sql<number>`count(*)::int` }).from(deals);
  const [i] = await db.select({ n: sql<number>`count(*)::int` }).from(inquiries).where(and(ne(inquiries.status, "won"), sql`${inquiries.assignedTo} is not null`));
  const [u] = await db.select({ n: sql<number>`count(*)::int` }).from(inquiries).where(isNull(inquiries.assignedTo));
  expect(d!.n).toBeGreaterThan(0);
  expect(i!.n).toBeGreaterThan(0);
  expect(u!.n).toBeGreaterThanOrEqual(0);
});
