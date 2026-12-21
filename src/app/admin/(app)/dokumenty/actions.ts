"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { runAction } from "@/server/admin/run-action";
import { formToObject, type ActionResult } from "@/server/admin/form-data";
import { uploadDocument, uploadDocumentSchema } from "@/server/admin/documents";

export async function uploadDocumentAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const o = formToObject(fd);
    const input = uploadDocumentSchema.parse({ kind: o.kind, name: o.name, propertyRef: o.propertyRef, validUntil: o.validUntil || null });
    const file = fd.get("file");
    if (!(file instanceof File)) throw new Error("Vyberte soubor.");
    await uploadDocument(await getDb(), user, input, new Uint8Array(await file.arrayBuffer()));
    revalidatePath("/admin/dokumenty");
  }, "Dokument nahrán");
}
