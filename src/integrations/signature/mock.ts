import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { PDFDocument, rgb } from "pdf-lib";
import type { StorageProvider } from "@/integrations/storage";
import { safeKey } from "@/integrations/storage";
import { type SignatureEvent, type SignatureProvider, type SignatureStatus, type Signer, WebhookAuthError } from "./types";

type Envelope = { contractId: string; signers: Signer[]; signed: string[]; status: SignatureStatus };

const secret = () => process.env.SIGNATURE_WEBHOOK_SECRET ?? process.env.AUTH_SECRET ?? "dev-only-signature-secret";
export const signMockPayload = (body: string) => createHmac("sha256", secret()).update(body).digest("hex");

/**
 * Mock podpisu: obálky ukládá do úložiště (`signatures/mock/…`), nikam nic neposílá.
 * Simulaci podpisu/odmítnutí obstará `simulate`, které vyrobí podepsaný webhook
 * a pošle ho stejnou cestou jako skutečný poskytovatel.
 */
export function mockSignatureProvider(storage: StorageProvider): SignatureProvider & {
  simulate(externalId: string, action: "sign" | "decline" | "expire", signer?: string): Promise<Request>;
  envelope(externalId: string): Promise<Envelope | null>;
} {
  const key = (id: string, ext: string) => safeKey(`signatures/mock/${id}.${ext}`);
  const enc = new TextEncoder();
  const load = async (id: string): Promise<Envelope | null> => {
    const raw = await storage.get("documents", key(id, "json"));
    return raw ? (JSON.parse(new TextDecoder().decode(raw)) as Envelope) : null;
  };
  const save = (id: string, e: Envelope) => storage.put("documents", key(id, "json"), enc.encode(JSON.stringify(e)));

  return {
    code: "mock",
    async createEnvelope({ contractId, pdf, signers }) {
      const externalId = `mock-${randomUUID()}`;
      await storage.put("documents", key(externalId, "pdf"), pdf);
      await save(externalId, { contractId, signers: [...signers].sort((a, b) => a.order - b.order), signed: [], status: "created" });
      return { externalId };
    },
    async send(externalId) {
      const e = await load(externalId);
      if (!e) throw new Error("Obálka neexistuje.");
      await save(externalId, { ...e, status: "sent" });
    },
    async getStatus(externalId) {
      return (await load(externalId))?.status ?? "error";
    },
    async cancel(externalId) {
      const e = await load(externalId);
      if (e) await save(externalId, { ...e, status: "cancelled" });
    },
    async downloadSigned(externalId) {
      const e = await load(externalId);
      const src = await storage.get("documents", key(externalId, "pdf"));
      if (!e || !src || e.status !== "completed") throw new Error("Podepsaný dokument není k dispozici.");
      const doc = await PDFDocument.load(src);
      const page = doc.getPages()[doc.getPageCount() - 1]!;
      // Standardní písmo umí jen ASCII – razítko je proto bez diakritiky.
      page.drawText(`MOCK – elektronicky podepsano (${e.signed.length} podpisu), obalka ${externalId}`.replace("–", "-"), {
        x: 56, y: 14, size: 7, color: rgb(0.4, 0.4, 0.4),
      });
      doc.setModificationDate(new Date());
      return doc.save();
    },
    async parseWebhook(request) {
      const body = await request.text();
      const sig = request.headers.get("x-mock-signature") ?? "";
      const expected = signMockPayload(body);
      if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) throw new WebhookAuthError("Neplatný podpis webhooku.");
      const parsed = JSON.parse(body) as { events?: SignatureEvent[] };
      return Array.isArray(parsed.events) ? parsed.events : [];
    },
    async simulate(externalId, action, signer) {
      const e = await load(externalId);
      if (!e) throw new Error("Obálka neexistuje.");
      if (e.status !== "sent" && e.status !== "partially_signed") throw new Error("Obálka už není k podpisu.");
      const at = new Date().toISOString();
      const events: SignatureEvent[] = [];
      if (action === "sign") {
        const next = signer ?? e.signers.find((s) => !e.signed.includes(s.id))?.id;
        if (!next) throw new Error("Všichni už podepsali.");
        e.signed.push(next);
        events.push({ externalId, eventId: randomUUID(), type: "signer_signed", signer: next, at, payload: { signer: next } });
        e.status = e.signed.length >= e.signers.length ? "completed" : "partially_signed";
        if (e.status === "completed") events.push({ externalId, eventId: randomUUID(), type: "completed", at, payload: {} });
      } else {
        e.status = action === "decline" ? "declined" : "expired";
        events.push({ externalId, eventId: randomUUID(), type: action === "decline" ? "declined" : "expired", signer, at, payload: {} });
      }
      await save(externalId, e);
      const body = JSON.stringify({ events });
      return new Request("http://mock/webhook", { method: "POST", body, headers: { "content-type": "application/json", "x-mock-signature": signMockPayload(body) } });
    },
    envelope: load,
  };
}
