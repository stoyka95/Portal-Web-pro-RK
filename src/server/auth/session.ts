import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { io } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { appUsers } from "@/server/db/generated/schema";
import { authProvider } from "./provider";
import { createSessionToken, readSessionToken, SESSION_TTL_MS } from "./token";
import { ForbiddenError, type Role, type SessionUser } from "./types";

export const SESSION_COOKIE = "rk_session";

export async function startSession(userId: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, createSessionToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Přihlášený uživatel pro tento požadavek (neaktivní účet = odhlášen). */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  // Nejdřív dynamická API: výsledek závisí na požadavku a nesmí se předrenderovat
  // (při buildu nemusí být nastavené ani heslo pro ukázku).
  const jar = await cookies();
  await io();
  if (!authProvider.enabled) return null;
  const userId = readSessionToken(jar.get(SESSION_COOKIE)?.value);
  if (!userId) return null;
  const db = await getDb();
  const [u] = await db
    .select({ id: appUsers.id, role: appUsers.role, firstName: appUsers.firstName, lastName: appUsers.lastName, email: appUsers.email })
    .from(appUsers)
    .where(and(eq(appUsers.id, userId), eq(appUsers.active, true)))
    .limit(1);
  return u ? { ...u, role: u.role as Role } : null;
});

/** Stránky administrace: bez přihlášení přesměruje na přihlášení. */
export async function requireUser(...roles: Role[]): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/prihlaseni");
  if (roles.length && !roles.includes(user.role)) throw new ForbiddenError();
  return user;
}
