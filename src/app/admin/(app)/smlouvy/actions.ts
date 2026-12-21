"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { runAction } from "@/server/admin/run-action";
import { formToObject, type ActionResult } from "@/server/admin/form-data";
import {
  cancelSignature, changeContractStatus, createContract, createContractSchema, processSignatureEvents, sendForSignature, sendSchema, updateContractData,
} from "@/server/admin/contracts";
import { assertContractAccess } from "@/server/auth/permissions";
import { getMockSignature } from "@/integrations/signature";
import { signatureRequests } from "@/server/db/generated/schema";
import { and, eq, inArray } from "drizzle-orm";

const touch = (id?: string) => {
  revalidatePath("/admin/smlouvy");
  revalidatePath("/admin");
  if (id) revalidatePath(`/admin/smlouvy/${id}`);
};

export async function createContractAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const r = await runAction(async () => createContract(await getDb(), user, createContractSchema.parse(formToObject(fd))));
  if (r.ok && r.data) {
    touch();
    redirect(`/admin/smlouvy/${r.data.id}`);
  }
  return r.ok ? { ok: true } : r;
}

export async function updateContractAction(id: string, _prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const o = formToObject(fd);
    const data: Record<string, string> = {};
    for (const [k, v] of Object.entries(o)) if (k.startsWith("f:") && typeof v === "string") data[k.slice(2)] = v;
    await updateContractData(await getDb(), user, z.uuid().parse(id), data);
    touch(id);
  }, "Uloženo");
}

export async function contractStatusAction(id: string, to: string): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await changeContractStatus(await getDb(), user, z.uuid().parse(id), z.string().parse(to));
    touch(id);
  }, "Stav změněn");
}

export async function sendContractAction(id: string, provider: string): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await sendForSignature(await getDb(), user, z.uuid().parse(id), sendSchema.parse({ provider, confirmed: true }));
    touch(id);
  }, "Odesláno k podpisu (mock – nikomu nic neodešlo).");
}

export async function cancelSignatureAction(id: string): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await cancelSignature(await getDb(), user, z.uuid().parse(id));
    touch(id);
  }, "Podpis zrušen");
}

/** Jen mock: vyrobí podepsaný webhook a zpracuje ho stejně jako skutečný. */
export async function simulateSignatureAction(id: string, action: "sign" | "decline"): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const db = await getDb();
    await assertContractAccess(db, user, z.uuid().parse(id));
    const [req] = await db.select().from(signatureRequests)
      .where(and(eq(signatureRequests.contractId, id), eq(signatureRequests.provider, "mock"), inArray(signatureRequests.status, ["sent", "partially_signed"]))).limit(1);
    if (!req?.externalId) throw new Error("Smlouva nečeká na podpis přes mock.");
    const mock = getMockSignature();
    const events = await mock.parseWebhook(await mock.simulate(req.externalId, z.enum(["sign", "decline"]).parse(action)));
    await processSignatureEvents(db, mock, events);
    touch(id);
  }, action === "sign" ? "Simulován podpis" : "Simulováno odmítnutí");
}
