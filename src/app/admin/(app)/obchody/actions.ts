"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { runAction } from "@/server/admin/run-action";
import { formToObject, type ActionResult } from "@/server/admin/form-data";
import {
  CHECKLIST_KEYS, DEAL_STAGES, createDeal, dealSchema, dealUpdateSchema, moveDealStage, setChecklistItem, updateDeal,
} from "@/server/admin/deals";

const touch = (id?: string) => {
  revalidatePath("/admin/obchody");
  revalidatePath("/admin");
  if (id) revalidatePath(`/admin/obchody/${id}`);
};

export async function moveDealAction(id: string, stage: string): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await moveDealStage(await getDb(), user, z.uuid().parse(id), z.enum(DEAL_STAGES).parse(stage));
    touch(id);
  }, "Fáze uložena");
}

export async function checklistAction(id: string, item: string, done: boolean): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await setChecklistItem(await getDb(), user, z.uuid().parse(id), z.enum(CHECKLIST_KEYS).parse(item), z.boolean().parse(done));
    touch(id);
  });
}

export async function updateDealAction(id: string, _prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const o = formToObject(fd);
    await updateDeal(await getDb(), user, z.uuid().parse(id), dealUpdateSchema.parse({
      priceAgreedCzk: o.priceAgreedCzk ?? null,
      commissionCzk: o.commissionCzk ?? null,
      expectedClose: o.expectedClose || null,
      buyerContactId: o.buyerContactId || null,
    }));
    touch(id);
  }, "Uloženo");
}

export async function createDealAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const r = await runAction(async () => {
    const o = formToObject(fd);
    return createDeal(await getDb(), user, dealSchema.parse({
      propertyId: o.propertyId,
      buyerContactId: o.buyerContactId || null,
      brokerId: o.brokerId || null,
      priceAgreedCzk: o.priceAgreedCzk ?? null,
      commissionCzk: o.commissionCzk ?? null,
      expectedClose: o.expectedClose || null,
    }));
  });
  if (r.ok && r.data) {
    touch();
    redirect(`/admin/obchody/${r.data.id}`);
  }
  return r.ok ? { ok: true } : r;
}
