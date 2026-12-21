import "server-only";
import { getStorage } from "@/integrations/storage";
import { mockSignatureProvider } from "./mock";
import type { ProviderCode, SignatureProvider } from "./types";

export type { Signer, SignatureEvent, SignatureProvider, SignatureStatus, ProviderCode } from "./types";
export { WebhookAuthError } from "./types";

let mock: ReturnType<typeof mockSignatureProvider> | null = null;
export const getMockSignature = () => (mock ??= mockSignatureProvider(getStorage()));

/** Poskytovatelé dostupní v této instalaci. V demu a bez klíčů jen mock – žádné skutečné podpisy. */
export function availableProviders(): ProviderCode[] {
  return ["mock"];
}

export function getSignatureProvider(code: string): SignatureProvider {
  if (code === "mock") return getMockSignature();
  // DigiSign a Signi: rozhraní je připravené, implementace až s přístupy a souhlasem (docs/05-integrace.md).
  throw new Error(`Poskytovatel podpisu „${code}“ není v této instalaci nastavený.`);
}
