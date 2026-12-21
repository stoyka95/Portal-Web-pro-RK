import { describe, expect, it } from "vitest";
import { and, eq, ne } from "drizzle-orm";
import { PDFDocument } from "pdf-lib";
import { getDb } from "@/server/db/client";
import { appUsers, contractTemplates, contracts, deals, documents, emailOutbox, signatureEvents } from "@/server/db/generated/schema";
import type { Role, SessionUser } from "@/server/auth/types";
import { ForbiddenError } from "@/server/auth/types";
import { ConstraintError } from "@/server/admin/properties";
import {
  changeContractStatus, contractPdf, createContract, getContract, missingKeys, processSignatureEvents, renderTemplate, sendForSignature, templateKeys, updateContractData,
} from "@/server/admin/contracts";
import { mockSignatureProvider } from "@/integrations/signature/mock";
import { WebhookAuthError } from "@/integrations/signature";
import type { StorageProvider } from "@/integrations/storage";

async function usersByRole(role: Role): Promise<SessionUser[]> {
  const db = await getDb();
  const rows = await db.select().from(appUsers).where(and(eq(appUsers.role, role), eq(appUsers.active, true)));
  return rows.map((u) => ({ id: u.id, role, firstName: u.firstName, lastName: u.lastName, email: u.email }));
}
const memoryStorage = (): StorageProvider & { keys: () => string[] } => {
  const m = new Map<string, Uint8Array>();
  return {
    put: async (b, k, d) => void m.set(`${b}/${k}`, d),
    get: async (b, k) => m.get(`${b}/${k}`) ?? null,
    remove: async (b, k) => void m.delete(`${b}/${k}`),
    keys: () => [...m.keys()],
  };
};

describe("šablony", () => {
  it("klíče, vykreslení a chybějící pole", () => {
    const body = "Smlouva {{cislo}} – {{ klient.jmeno }}, cena {{cena}}. Znovu {{cislo}}.";
    expect(templateKeys(body)).toEqual(["cislo", "klient.jmeno", "cena"]);
    expect(renderTemplate(body, { cislo: "S-1", "klient.jmeno": "Jana" })).toBe("Smlouva S-1 – Jana, cena ⟦chybí: cena⟧. Znovu S-1.");
    expect(missingKeys(body, { cislo: "S-1", cena: " " })).toEqual(["klient.jmeno", "cena"]);
  });
});

describe("smlouva od šablony po podpis", () => {
  it("předvyplnění → kontrola → připraveno → podpis (mock) → PDF v dokumentech; duplicitní webhook nic nezmění", async () => {
    const db = await getDb();
    const [a, b] = await usersByRole("broker");
    const storage = memoryStorage();
    const provider = mockSignatureProvider(storage);
    const [deal] = await db.select().from(deals).where(and(eq(deals.brokerId, a!.id), ne(deals.stage, "done"))).limit(1);
    const [tpl] = await db.select().from(contractTemplates).where(eq(contractTemplates.code, "brokerage_exclusive")).limit(1);

    await expect(createContract(db, b!, { templateId: tpl!.id, dealId: deal!.id })).rejects.toBeInstanceOf(ForbiddenError);
    const { id, number } = await createContract(db, a!, { templateId: tpl!.id, dealId: deal!.id });
    expect(number).toMatch(/^S-\d{4}-\d{4}$/);
    let v = await getContract(db, a!, id);
    expect(v.data.cislo).toBe(number);
    expect(v.data["kancelar.nazev"]).toBeTruthy();
    expect(v.parties.map((p) => p.role)).toContain("broker");
    await expect(getContract(db, b!, id)).rejects.toBeInstanceOf(ForbiddenError);

    // Bez provize nejde do „připraveno“.
    await updateContractData(db, a!, id, { provize: "" });
    await changeContractStatus(db, a!, id, "in_review");
    await expect(changeContractStatus(db, a!, id, "ready")).rejects.toBeInstanceOf(ConstraintError);
    await updateContractData(db, a!, id, { provize: "3 % z kupní ceny", "klient.adresa": "Smyšlená 1, Brno", "klient.kontakt": "x@example.com", "makler.jmeno": "M", "protistrana.jmeno": "—", "nemovitost.adresa": "Vzorová 1" });
    v = await getContract(db, a!, id);
    await updateContractData(db, a!, id, Object.fromEntries(v.missing.map((k) => [k, "doplněno"])));
    await changeContractStatus(db, a!, id, "ready");
    await expect(updateContractData(db, a!, id, { cena: "1 Kč" })).rejects.toBeInstanceOf(ConstraintError);

    const draftPdf = await contractPdf(db, a!, id, storage);
    expect((await PDFDocument.load(draftPdf.pdf)).getPageCount()).toBeGreaterThan(0);
    await expect(sendForSignature(db, a!, id, { provider: "mock", confirmed: true }, provider)).resolves.toBeTruthy();
    await expect(sendForSignature(db, a!, id, { provider: "mock", confirmed: true }, provider)).rejects.toBeInstanceOf(ConstraintError);
    v = await getContract(db, a!, id);
    expect(v.contract.status).toBe("sent");
    const externalId = v.requests[0]!.externalId!;

    // Podvržený webhook neprojde.
    await expect(provider.parseWebhook(new Request("http://x", { method: "POST", body: JSON.stringify({ events: [] }), headers: { "x-mock-signature": "00" } }))).rejects.toBeInstanceOf(WebhookAuthError);

    // Podpisy postupně; každý webhook doručíme dvakrát.
    for (let i = 0; i < v.parties.length; i++) {
      const req = await provider.simulate(externalId, "sign");
      const events = await provider.parseWebhook(req);
      const first = await processSignatureEvents(db, provider, events, storage);
      const again = await processSignatureEvents(db, provider, events, storage);
      expect(first.applied).toBe(events.length);
      expect(again.applied).toBe(0);
    }
    v = await getContract(db, a!, id);
    expect(v.contract.status).toBe("signed");
    expect(v.contract.signedAt).toBeTruthy();
    expect(v.parties.every((p) => p.signedAt)).toBe(true);
    const docs = await db.select().from(documents).where(eq(documents.contractId, id));
    expect(docs).toHaveLength(1);
    expect(docs[0]!.kind).toBe("contract_pdf");
    expect(storage.keys()).toContain(`documents/${docs[0]!.path}`);
    const signed = await contractPdf(db, a!, id, storage);
    expect(signed.filename).toContain("podepsano");
    const evs = await db.select().from(signatureEvents).where(eq(signatureEvents.requestId, v.requests[0]!.id));
    expect(evs).toHaveLength(v.parties.length + 1);
    // V demu se nic neodeslalo e-mailem.
    expect(await db.select().from(emailOutbox).where(eq(emailOutbox.template, `contract:${id}`))).toHaveLength(0);
    const [row] = await db.select().from(contracts).where(eq(contracts.id, id));
    expect(row!.filePath).toBe(docs[0]!.path);
  });

  it("odmítnutí podpisu", async () => {
    const db = await getDb();
    const [a] = await usersByRole("broker");
    const storage = memoryStorage();
    const provider = mockSignatureProvider(storage);
    const [deal] = await db.select().from(deals).where(and(eq(deals.brokerId, a!.id), ne(deals.stage, "done"))).limit(1);
    const [tpl] = await db.select().from(contractTemplates).where(eq(contractTemplates.code, "reservation")).limit(1);
    const { id } = await createContract(db, a!, { templateId: tpl!.id, dealId: deal!.id });
    let v = await getContract(db, a!, id);
    await updateContractData(db, a!, id, Object.fromEntries(v.missing.map((k) => [k, "doplněno"])));
    await changeContractStatus(db, a!, id, "in_review");
    await changeContractStatus(db, a!, id, "ready");
    await sendForSignature(db, a!, id, { provider: "mock", confirmed: true }, provider);
    v = await getContract(db, a!, id);
    const events = await provider.parseWebhook(await provider.simulate(v.requests[0]!.externalId!, "decline"));
    await processSignatureEvents(db, provider, events, storage);
    v = await getContract(db, a!, id);
    expect(v.contract.status).toBe("declined");
    expect(v.requests[0]!.status).toBe("declined");
  });
});

describe("dokumenty", () => {
  it("asistentka nevidí kopie dokladů; otevření dokladu jde do auditu; nahrát jde jen PDF/obrázek ke své nabídce", async () => {
    const { listDocuments, openDocument, uploadDocument } = await import("@/server/admin/documents");
    const { auditLog, properties } = await import("@/server/db/generated/schema");
    const db = await getDb();
    const [admin] = await usersByRole("admin");
    const [assistant] = await usersByRole("assistant");
    const [a, b] = await usersByRole("broker");
    const storage = memoryStorage();
    const [own] = await db.select().from(properties).where(eq(properties.brokerId, a!.id)).limit(1);
    const [foreign] = await db.select().from(properties).where(eq(properties.brokerId, b!.id)).limit(1);
    const pdf = new TextEncoder().encode("%PDF-1.4 test");
    const idDoc = await uploadDocument(db, a!, { kind: "id_copy", name: "OP klienta", propertyRef: own!.refCode, validUntil: null }, pdf, storage);
    await expect(uploadDocument(db, a!, { kind: "penb", name: "PENB", propertyRef: foreign!.refCode, validUntil: null }, pdf, storage)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(uploadDocument(db, a!, { kind: "penb", name: "PENB", propertyRef: own!.refCode, validUntil: null }, new TextEncoder().encode("<script>"), storage)).rejects.toBeInstanceOf(ForbiddenError);
    expect((await listDocuments(db, assistant!, {})).some((d) => d.kind === "id_copy")).toBe(false);
    await expect(openDocument(db, assistant!, idDoc.id, storage)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(openDocument(db, b!, idDoc.id, storage)).rejects.toBeInstanceOf(ForbiddenError);
    const opened = await openDocument(db, admin!, idDoc.id, storage);
    expect(opened.type).toBe("application/pdf");
    const audits = await db.select().from(auditLog).where(and(eq(auditLog.action, "document.view"), eq(auditLog.entityId, idDoc.id)));
    expect(audits).toHaveLength(1);
  });
});
