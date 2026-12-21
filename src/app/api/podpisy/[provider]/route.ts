import { NextResponse } from "next/server";
import { getDb } from "@/server/db/client";
import { processSignatureEvents } from "@/server/admin/contracts";
import { getSignatureProvider, WebhookAuthError } from "@/integrations/signature";

/** Webhook poskytovatele podpisu. Ověří se podpis, události se uloží idempotentně a zpracují. */
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider: code } = await params;
  let provider;
  try {
    provider = getSignatureProvider(code);
  } catch {
    return NextResponse.json({ error: "unknown provider" }, { status: 404 });
  }
  try {
    const events = await provider.parseWebhook(req);
    const r = await processSignatureEvents(await getDb(), provider, events);
    return NextResponse.json(r);
  } catch (e) {
    if (e instanceof WebhookAuthError) return NextResponse.json({ error: "invalid signature" }, { status: 401 });
    console.error(e);
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
}
