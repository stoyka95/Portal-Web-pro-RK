import { aliasedTable, and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { AppDb } from "@/server/db/client";
import {
  appUsers, contacts, contractParties, contractTemplates, contracts, deals, documents, properties, settings, signatureEvents, signatureRequests,
} from "@/server/db/generated/schema";
import { writeAudit } from "@/server/audit";
import { assertContractAccess, assertDealAccess, contractReadWhere } from "@/server/auth/permissions";
import { ForbiddenError, NotFoundError, type SessionUser } from "@/server/auth/types";
import { ConstraintError } from "./properties";
import { contactName } from "./contacts";
import { CONTRACT_STATUSES, contractStatusLabel } from "./contract-labels";
import { getStorage, type StorageProvider } from "@/integrations/storage";
import { getSignatureProvider, type SignatureEvent, type SignatureProvider, type Signer } from "@/integrations/signature";
import { markdownToPdf } from "@/server/pdf/markdown-pdf";
import { isDemo } from "@/lib/env";
import { formatCzk } from "@/lib/format";

// ── Šablony ─────────────────────────────────────────────────────────────────
const KEY_RE = /\{\{\s*([a-z0-9_.]+)\s*\}\}/gi;

/** Zástupné klíče šablony v pořadí výskytu (bez opakování). */
export function templateKeys(body: string): string[] {
  return [...new Set([...body.matchAll(KEY_RE)].map((m) => m[1]!))];
}

/** Doplní hodnoty; chybějící pole zůstane vidět jako ⟦chybí: klíč⟧. */
export function renderTemplate(body: string, data: Record<string, string>): string {
  return body.replace(KEY_RE, (_, k: string) => {
    const v = data[k]?.trim();
    return v ? v : `⟦chybí: ${k}⟧`;
  });
}

export const missingKeys = (body: string, data: Record<string, string>) => templateKeys(body).filter((k) => !data[k]?.trim());

/** Popisky polí ve formuláři smlouvy. */
export const fieldLabel: Record<string, string> = {
  cislo: "Číslo smlouvy", datum: "Datum", cena: "Cena / nájemné", provize: "Provize", platnost_do: "Platnost do",
  "kancelar.nazev": "Kancelář", "kancelar.ico": "IČO kanceláře", "makler.jmeno": "Makléř",
  "klient.jmeno": "Klient", "klient.adresa": "Adresa klienta", "klient.kontakt": "Kontakt na klienta",
  "nemovitost.popis": "Nemovitost", "nemovitost.adresa": "Adresa nemovitosti", "protistrana.jmeno": "Protistrana",
};

/** Pole, bez kterých zprostředkovatelská smlouva nejde odeslat (zákon č. 39/2020 Sb.). */
const REQUIRED_BY_LAW: Record<string, string[]> = {
  brokerage_exclusive: ["nemovitost.popis", "cena", "provize", "platnost_do"],
  brokerage_open: ["nemovitost.popis", "cena", "provize"],
};

export async function listTemplates(db: AppDb) {
  return db.select({ id: contractTemplates.id, code: contractTemplates.code, version: contractTemplates.version, name: contractTemplates.name, legalReviewedAt: contractTemplates.legalReviewedAt })
    .from(contractTemplates).where(eq(contractTemplates.isActive, true)).orderBy(asc(contractTemplates.name), desc(contractTemplates.version));
}

const czDate = (d: Date) => new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: "numeric", year: "numeric" }).format(d);
const addMonths = (d: Date, n: number) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, d.getUTCDate() - 1));

const seller = aliasedTable(contacts, "seller");
const buyer = aliasedTable(contacts, "buyer");

/** Předvyplnění z obchodu, nabídky, kontaktů a nastavení kanceláře. Adresy jsou interní – smlouva se nezveřejňuje. */
export async function prefill(db: AppDb, dealId: string, now = new Date()): Promise<{ data: Record<string, string>; propertyId: string; validUntil: string | null }> {
  const [row] = await db
    .select({ d: deals, p: properties, s: seller, b: buyer, bf: appUsers.firstName, bl: appUsers.lastName })
    .from(deals)
    .innerJoin(properties, eq(properties.id, deals.propertyId))
    .leftJoin(seller, eq(seller.id, deals.sellerContactId))
    .leftJoin(buyer, eq(buyer.id, deals.buyerContactId))
    .leftJoin(appUsers, eq(appUsers.id, deals.brokerId))
    .where(eq(deals.id, dealId)).limit(1);
  if (!row) throw new NotFoundError("Obchod neexistuje.");
  const [agency] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, "agency"));
  const a = (agency?.value ?? {}) as { name?: string; ico?: string };
  const { d, p, s, b } = row;
  const validUntil = addMonths(now, 6);
  const area = p.category === "land" ? p.plotArea : p.usableArea;
  const data: Record<string, string> = {
    datum: czDate(now),
    "kancelar.nazev": a.name ?? "",
    "kancelar.ico": a.ico ?? "",
    "makler.jmeno": row.bf ? `${row.bf} ${row.bl}` : "",
    "klient.jmeno": s ? contactName(s) : "",
    "klient.adresa": s?.address ?? "",
    "klient.kontakt": s ? [s.email, s.phone].filter(Boolean).join(", ") : "",
    "protistrana.jmeno": b ? contactName(b) : "",
    "nemovitost.popis": `${p.title}${area && !p.title.includes("m²") ? `, ${area} m²` : ""}`,
    "nemovitost.adresa": [p.street && p.houseNo ? `${p.street} ${p.houseNo}` : p.street, p.city].filter(Boolean).join(", "),
    cena: d.priceAgreedCzk ? formatCzk(Number(d.priceAgreedCzk)) : p.priceCzk ? formatCzk(p.priceCzk) : "",
    provize: d.commissionCzk ? `${formatCzk(d.commissionCzk)} včetně DPH` : "",
    platnost_do: czDate(validUntil),
  };
  return { data, propertyId: p.id, validUntil: validUntil.toISOString().slice(0, 10) };
}

// ── Seznam a detail ─────────────────────────────────────────────────────────
export type ContractFilters = { q?: string; status?: string; propertyId?: string };

export async function listContracts(db: AppDb, user: SessionUser, f: ContractFilters) {
  const where: SQL[] = [contractReadWhere(user)];
  if (f.status && (CONTRACT_STATUSES as readonly string[]).includes(f.status)) where.push(eq(contracts.status, f.status));
  if (f.propertyId) where.push(eq(contracts.propertyId, f.propertyId));
  if (f.q) where.push(or(ilike(contracts.number, `%${f.q}%`), ilike(properties.refCode, `%${f.q}%`), ilike(properties.title, `%${f.q}%`)) ?? sql`true`);
  return db
    .select({
      id: contracts.id, number: contracts.number, status: contracts.status, createdAt: contracts.createdAt, signedAt: contracts.signedAt,
      validUntil: contracts.validUntil, exclusive: contracts.exclusive, dealId: contracts.dealId,
      template: contractTemplates.name, legalReviewedAt: contractTemplates.legalReviewedAt,
      propertyId: properties.id, ref: properties.refCode, propertyTitle: properties.title,
    })
    .from(contracts)
    .innerJoin(contractTemplates, eq(contractTemplates.id, contracts.templateId))
    .leftJoin(properties, eq(properties.id, contracts.propertyId))
    .where(and(...where))
    .orderBy(desc(contracts.createdAt))
    .limit(300);
}

export async function getContract(db: AppDb, user: SessionUser, id: string) {
  await assertContractAccess(db, user, id);
  const [row] = await db.select({ c: contracts, t: contractTemplates, ref: properties.refCode, propertyTitle: properties.title })
    .from(contracts).innerJoin(contractTemplates, eq(contractTemplates.id, contracts.templateId))
    .leftJoin(properties, eq(properties.id, contracts.propertyId)).where(eq(contracts.id, id)).limit(1);
  if (!row) throw new NotFoundError("Smlouva neexistuje.");
  const data = (row.c.data ?? {}) as Record<string, string>;
  const parties = await db.select({ p: contractParties, cf: contacts.firstName, cl: contacts.lastName, cc: contacts.companyName, ce: contacts.email, uf: appUsers.firstName, ul: appUsers.lastName, ue: appUsers.email })
    .from(contractParties).leftJoin(contacts, eq(contacts.id, contractParties.contactId)).leftJoin(appUsers, eq(appUsers.id, contractParties.userId))
    .where(eq(contractParties.contractId, id)).orderBy(asc(contractParties.signOrder));
  const requests = await db.select().from(signatureRequests).where(eq(signatureRequests.contractId, id)).orderBy(desc(signatureRequests.sentAt));
  const events = requests.length
    ? await db.select().from(signatureEvents).where(inArray(signatureEvents.requestId, requests.map((r) => r.id))).orderBy(desc(signatureEvents.receivedAt))
    : [];
  const docs = await db.select().from(documents).where(eq(documents.contractId, id)).orderBy(desc(documents.createdAt));
  const keys = templateKeys(row.t.body);
  return {
    contract: row.c, template: row.t, ref: row.ref, propertyTitle: row.propertyTitle, data, keys,
    missing: missingKeys(row.t.body, data),
    lawMissing: (REQUIRED_BY_LAW[row.t.code] ?? []).filter((k) => !data[k]?.trim()),
    preview: row.c.renderedBody ?? renderTemplate(row.t.body, data),
    parties: parties.map((x) => ({
      ...x.p,
      name: x.p.userId ? `${x.uf} ${x.ul}` : (x.cc ?? `${x.cf ?? ""} ${x.cl ?? ""}`.trim()),
      email: x.p.userId ? x.ue : x.ce,
    })),
    requests, events, documents: docs,
    editable: row.c.status === "draft" || row.c.status === "in_review",
  };
}
export type ContractView = Awaited<ReturnType<typeof getContract>>;

// ── Změny ───────────────────────────────────────────────────────────────────
export const createContractSchema = z.object({ templateId: z.uuid("Vyberte šablonu."), dealId: z.uuid("Vyberte obchod.") });

/** Nová smlouva z šablony k obchodu; pole se předvyplní, strany se doplní z obchodu. */
export async function createContract(db: AppDb, user: SessionUser, input: z.infer<typeof createContractSchema>, now = new Date()) {
  if (user.role === "broker") await assertDealAccess(db, user, input.dealId, "write");
  else await assertDealAccess(db, user, input.dealId, "read");
  const [t] = await db.select().from(contractTemplates).where(and(eq(contractTemplates.id, input.templateId), eq(contractTemplates.isActive, true))).limit(1);
  if (!t) throw new NotFoundError("Šablona neexistuje.");
  const [d] = await db.select().from(deals).where(eq(deals.id, input.dealId));
  const pre = await prefill(db, input.dealId, now);
  const exclusive = t.code === "brokerage_exclusive" ? true : t.code === "brokerage_open" ? false : null;
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('contract-number'))`);
    const year = now.getUTCFullYear();
    const [last] = await tx.select({ n: sql<number>`coalesce(max(substring(${contracts.number} from 8)::int), 0)` }).from(contracts).where(ilike(contracts.number, `S-${year}-%`));
    const number = `S-${year}-${String(Number(last?.n ?? 0) + 1).padStart(4, "0")}`;
    const data = { ...pre.data, cislo: number };
    const [c] = await tx.insert(contracts).values({
      number, templateId: t.id, dealId: input.dealId, propertyId: pre.propertyId, status: "draft", data,
      exclusive, validUntil: exclusive !== null || t.code === "reservation" ? pre.validUntil : null, createdBy: user.id,
    }).returning({ id: contracts.id });
    if (!c) throw new Error("Smlouvu se nepodařilo založit.");
    let order = 1;
    if (d?.sellerContactId) await tx.insert(contractParties).values({ contractId: c.id, contactId: d.sellerContactId, role: "client", signOrder: order++ });
    if (d?.buyerContactId && t.code !== "brokerage_exclusive" && t.code !== "brokerage_open") {
      await tx.insert(contractParties).values({ contractId: c.id, contactId: d.buyerContactId, role: "counterparty", signOrder: order++ });
    }
    if (d?.brokerId) await tx.insert(contractParties).values({ contractId: c.id, userId: d.brokerId, role: "broker", signOrder: order++ });
    await writeAudit(tx, { userId: user.id, action: "contract.create", entity: "contracts", entityId: c.id, diff: { template: `${t.code} v${t.version}` } });
    return { id: c.id, number };
  });
}

async function loadForWrite(db: AppDb, user: SessionUser, id: string) {
  await assertContractAccess(db, user, id);
  const [row] = await db.select({ c: contracts, t: contractTemplates }).from(contracts)
    .innerJoin(contractTemplates, eq(contractTemplates.id, contracts.templateId)).where(eq(contracts.id, id)).limit(1);
  if (!row) throw new NotFoundError("Smlouva neexistuje.");
  return row;
}

export const contractDataSchema = z.record(z.string().regex(/^[a-z0-9_.]+$/), z.string().trim().max(2000));

/** Úprava polí – jen v konceptu nebo při kontrole; text se přegeneruje. */
export async function updateContractData(db: AppDb, user: SessionUser, id: string, patch: Record<string, string>) {
  const { c, t } = await loadForWrite(db, user, id);
  if (c.status !== "draft" && c.status !== "in_review") throw new ConstraintError("Smlouvu v tomto stavu už nejde upravit. Vraťte ji do konceptu.");
  const allowed = new Set(templateKeys(t.body));
  const data = { ...(c.data as Record<string, string>) };
  for (const [k, v] of Object.entries(contractDataSchema.parse(patch))) if (allowed.has(k) && k !== "cislo") data[k] = v;
  await db.update(contracts).set({ data, renderedBody: null }).where(eq(contracts.id, id));
  await writeAudit(db, { userId: user.id, action: "contract.update", entity: "contracts", entityId: id });
}

const TRANSITIONS: Record<string, string[]> = {
  draft: ["in_review", "cancelled"],
  in_review: ["ready", "draft", "cancelled"],
  ready: ["draft", "cancelled"],
  declined: ["draft", "cancelled"],
  expired: ["draft", "cancelled"],
};
export const allowedContractTransitions = (status: string) => TRANSITIONS[status] ?? [];

/** Ruční změna stavu (koncept → ke kontrole → připraveno). Do „připraveno“ jen s vyplněnými poli. */
export async function changeContractStatus(db: AppDb, user: SessionUser, id: string, to: string) {
  const { c, t } = await loadForWrite(db, user, id);
  if (!allowedContractTransitions(c.status).includes(to)) {
    throw new ConstraintError(`Ze stavu „${contractStatusLabel[c.status]}“ nejde přejít do „${contractStatusLabel[to] ?? to}“.`);
  }
  const data = c.data as Record<string, string>;
  const set: Partial<typeof contracts.$inferInsert> = { status: to };
  if (to === "ready") {
    const missing = missingKeys(t.body, data);
    if (missing.length) throw new ConstraintError(`Doplňte pole: ${missing.map((k) => fieldLabel[k] ?? k).join(", ")}.`);
    set.renderedBody = renderTemplate(t.body, data);
  }
  if (to === "draft") set.renderedBody = null;
  await db.update(contracts).set(set).where(eq(contracts.id, id));
  await writeAudit(db, { userId: user.id, action: "contract.status", entity: "contracts", entityId: id, diff: { status: { from: c.status, to } } });
}

/** PDF smlouvy: z uloženého souboru (podepsaná) nebo vygenerované z textu. */
export async function contractPdf(db: AppDb, user: SessionUser, id: string, storage: StorageProvider = getStorage()): Promise<{ pdf: Uint8Array; filename: string }> {
  const { c, t } = await loadForWrite(db, user, id);
  if (c.filePath) {
    const stored = await storage.get("documents", c.filePath).catch(() => null);
    if (stored) return { pdf: stored, filename: `${c.number}-podepsano.pdf` };
  }
  const body = c.renderedBody ?? renderTemplate(t.body, c.data as Record<string, string>);
  const pdf = await markdownToPdf(body, {
    title: `${t.name} ${c.number}`,
    footer: `${c.number} · ${t.name} v${t.version}`,
    watermark: c.status === "signed" ? "KOPIE – originál ze seedu dema není uložen" : c.status === "ready" ? undefined : "NÁVRH",
  });
  return { pdf, filename: `${c.number}.pdf` };
}

// ── Podpis ──────────────────────────────────────────────────────────────────
export const sendSchema = z.object({ provider: z.enum(["mock", "digisign", "signi"]), confirmed: z.literal(true, { error: "Odeslání je potřeba potvrdit." }) });

/** Odešle připravenou smlouvu k podpisu. Bez právní kontroly šablony jen v demu. */
export async function sendForSignature(db: AppDb, user: SessionUser, id: string, input: z.infer<typeof sendSchema>, provider: SignatureProvider = getSignatureProvider(input.provider)) {
  const { c, t } = await loadForWrite(db, user, id);
  if (c.status !== "ready") throw new ConstraintError("K podpisu jde jen smlouva ve stavu „Připraveno“.");
  if (!t.legalReviewedAt && !isDemo()) throw new ForbiddenError("Šablonu nezkontroloval právník – mimo demo ji nejde odeslat.");
  const law = (REQUIRED_BY_LAW[t.code] ?? []).filter((k) => !(c.data as Record<string, string>)[k]?.trim());
  if (law.length) throw new ConstraintError(`Zákon vyžaduje: ${law.map((k) => fieldLabel[k] ?? k).join(", ")}.`);
  const view = await getContract(db, user, id);
  if (!view.parties.length) throw new ConstraintError("Smlouva nemá žádné podepisující.");
  const signers: Signer[] = view.parties.map((p) => ({ id: p.id, name: p.name, email: p.email ?? null, role: p.role as Signer["role"], order: p.signOrder }));
  const { pdf } = await contractPdf(db, user, id);
  const { externalId } = await provider.createEnvelope({ contractId: id, pdf, signers });
  await provider.send(externalId);
  await db.transaction(async (tx) => {
    await tx.insert(signatureRequests).values({ contractId: id, provider: provider.code, externalId, status: "sent", sentAt: sql`now()` });
    await tx.update(contracts).set({ status: "sent" }).where(eq(contracts.id, id));
    await writeAudit(tx, { userId: user.id, action: "contract.send", entity: "contracts", entityId: id, diff: { provider: provider.code, signers: signers.length } });
  });
  return { externalId };
}

/**
 * Zpracování událostí z webhooku. Každá událost se nejdřív uloží do `signature_events`
 * (unikátní klíč request + id události); duplicitní doručení se tím přeskočí.
 * Po dokončení se podepsané PDF uloží do dokumentů a už se nemění.
 */
export async function processSignatureEvents(db: AppDb, provider: SignatureProvider, events: SignatureEvent[], storage: StorageProvider = getStorage()) {
  let applied = 0;
  for (const e of events) {
    const [req] = await db.select().from(signatureRequests).where(and(eq(signatureRequests.provider, provider.code), eq(signatureRequests.externalId, e.externalId))).limit(1);
    if (!req) continue;
    const [inserted] = await db.insert(signatureEvents)
      .values({ requestId: req.id, externalEventId: e.eventId, event: e.type, payload: { ...e.payload, signer: e.signer ?? null, at: e.at } })
      .onConflictDoNothing().returning({ id: signatureEvents.id });
    if (!inserted) continue; // už zpracováno
    applied++;
    if (e.type === "signer_signed") {
      if (e.signer && /^[0-9a-f-]{36}$/.test(e.signer)) {
        await db.update(contractParties).set({ signedAt: e.at }).where(and(eq(contractParties.id, e.signer), eq(contractParties.contractId, req.contractId)));
      }
      await db.update(signatureRequests).set({ status: "partially_signed" }).where(and(eq(signatureRequests.id, req.id), eq(signatureRequests.status, "sent")));
      await db.update(contracts).set({ status: "partially_signed" }).where(and(eq(contracts.id, req.contractId), eq(contracts.status, "sent")));
    } else if (e.type === "completed") {
      const [c] = await db.select().from(contracts).where(eq(contracts.id, req.contractId));
      if (!c || c.status === "signed") continue;
      const pdf = await provider.downloadSigned(e.externalId);
      const key = `contracts/${c.number}-podepsano-${req.id.slice(0, 8)}.pdf`;
      await storage.put("documents", key, pdf);
      await db.transaction(async (tx) => {
        await tx.update(signatureRequests).set({ status: "completed", completedAt: e.at }).where(eq(signatureRequests.id, req.id));
        await tx.update(contracts).set({ status: "signed", signedAt: e.at, filePath: key }).where(eq(contracts.id, c.id));
        await tx.insert(documents).values({ kind: "contract_pdf", name: `${c.number} – podepsaná smlouva.pdf`, path: key, propertyId: c.propertyId, contractId: c.id, uploadedBy: c.createdBy });
        await writeAudit(tx, { userId: null, action: "contract.signed", entity: "contracts", entityId: c.id, diff: { provider: provider.code } });
      });
    } else {
      const status = e.type === "declined" ? "declined" : e.type === "expired" ? "expired" : "error";
      await db.update(signatureRequests).set({ status, lastError: e.type === "error" ? String(e.payload.message ?? "chyba") : null }).where(eq(signatureRequests.id, req.id));
      if (status !== "error") await db.update(contracts).set({ status }).where(eq(contracts.id, req.contractId));
    }
  }
  return { received: events.length, applied };
}

/** Zrušení rozeslané obálky (makléř si to rozmyslel). */
export async function cancelSignature(db: AppDb, user: SessionUser, id: string) {
  const { c } = await loadForWrite(db, user, id);
  if (c.status !== "sent" && c.status !== "partially_signed") throw new ConstraintError("Smlouva není rozeslaná k podpisu.");
  const reqs = await db.select().from(signatureRequests).where(and(eq(signatureRequests.contractId, id), inArray(signatureRequests.status, ["sent", "partially_signed"])));
  for (const r of reqs) {
    if (r.externalId) await getSignatureProvider(r.provider).cancel(r.externalId);
    await db.update(signatureRequests).set({ status: "cancelled" }).where(eq(signatureRequests.id, r.id));
  }
  await db.update(contracts).set({ status: "cancelled" }).where(eq(contracts.id, id));
  await writeAudit(db, { userId: user.id, action: "contract.cancel", entity: "contracts", entityId: id });
}

/** Obchody, ke kterým uživatel smí založit smlouvu. */
export async function dealOptions(db: AppDb, user: SessionUser) {
  return db.select({ id: deals.id, ref: properties.refCode, title: properties.title, stage: deals.stage })
    .from(deals).innerJoin(properties, eq(properties.id, deals.propertyId))
    .where(and(user.role === "broker" ? eq(deals.brokerId, user.id) : sql`true`, sql`${deals.stage} not in ('done','lost')`))
    .orderBy(asc(properties.refCode)).limit(500);
}
