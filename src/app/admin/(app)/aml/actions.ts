"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { runAction } from "@/server/admin/run-action";
import { formToObject, type ActionResult } from "@/server/admin/form-data";
import { amlCheckSchema, createAmlCheck } from "@/server/admin/aml";

export async function createAmlAction(_prev: ActionResult<{ id: string }> | null, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  return runAction(async () => {
    const o = formToObject(fd);
    const id = await createAmlCheck(await getDb(), user, amlCheckSchema.parse({
      ...o, isPep: o.isPep === "on", sanctionsChecked: o.sanctionsChecked === "on", idDocValidUntil: o.idDocValidUntil ?? "", dealId: o.dealId ?? "",
    }));
    revalidatePath("/admin/aml");
    revalidatePath("/admin");
    return { id };
  }, "AML kontrola uložena");
}
