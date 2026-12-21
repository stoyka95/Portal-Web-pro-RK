export type Signer = { id: string; name: string; email: string | null; role: "client" | "counterparty" | "broker"; order: number };

export type SignatureStatus = "created" | "sent" | "partially_signed" | "completed" | "declined" | "expired" | "cancelled" | "error";

/** Událost od poskytovatele po ověření webhooku. `eventId` je unikátní u poskytovatele. */
export type SignatureEvent = {
  externalId: string;
  eventId: string;
  type: "signer_signed" | "completed" | "declined" | "expired" | "error";
  signer?: string;
  at: string;
  payload: Record<string, unknown>;
};

export type ProviderCode = "mock" | "digisign" | "signi";

/** Rozhraní podle docs/05-integrace.md. Ostré implementace přibudou s přístupy. */
export interface SignatureProvider {
  readonly code: ProviderCode;
  createEnvelope(input: { contractId: string; pdf: Uint8Array; signers: Signer[] }): Promise<{ externalId: string }>;
  send(externalId: string): Promise<void>;
  getStatus(externalId: string): Promise<SignatureStatus>;
  cancel(externalId: string): Promise<void>;
  downloadSigned(externalId: string): Promise<Uint8Array>;
  parseWebhook(request: Request): Promise<SignatureEvent[]>;
}

export class WebhookAuthError extends Error {}
