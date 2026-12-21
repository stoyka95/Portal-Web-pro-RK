"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { authProvider } from "@/server/auth/provider";
import { endSession, startSession } from "@/server/auth/session";
import { rateLimit } from "@/server/forms/rate-limit";
import { writeAudit } from "@/server/audit";

export type LoginState = { message?: string; userId?: string };

const schema = z.object({ userId: z.uuid("Vyberte uživatele."), password: z.string().min(1, "Zadejte heslo.").max(200) });

export async function loginAction(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const parsed = schema.safeParse({ userId: fd.get("userId"), password: fd.get("password") });
  const userId = typeof fd.get("userId") === "string" ? String(fd.get("userId")) : undefined;
  if (!parsed.success) return { message: parsed.error.issues[0]?.message, userId };
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`login:${ip}`, 10)) return { message: "Příliš mnoho pokusů. Zkuste to za pár minut.", userId };
  const db = await getDb();
  const id = await authProvider.signIn(db, parsed.data);
  if (!id) return { message: "Špatné heslo nebo neaktivní účet.", userId };
  await startSession(id);
  await writeAudit(db, { userId: id, action: "auth.login", entity: "app_users", entityId: id });
  const next = String(fd.get("next") ?? "");
  redirect(next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin");
}

export async function logoutAction() {
  await endSession();
  redirect("/admin/prihlaseni");
}
