"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { runAction } from "@/server/admin/run-action";
import type { ActionResult } from "@/server/admin/form-data";
import { outreachSchema, sendOutreach } from "@/server/admin/matching";

export async function outreachAction(propertyId: string, contactIds: string[]): Promise<ActionResult<{ queued: number; skipped: number }>> {
  const user = await requireUser();
  return runAction(async () => {
    const r = await sendOutreach(await getDb(), user, outreachSchema.parse({ propertyId, contactIds, confirmed: true }));
    revalidatePath("/admin/parovani");
    return r;
  });
}
