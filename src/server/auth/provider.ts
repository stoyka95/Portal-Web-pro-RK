import "server-only";
import { timingSafeEqual } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import type { AppDb } from "@/server/db/client";
import { appUsers } from "@/server/db/generated/schema";
import { isDemo } from "@/lib/env";
import type { Role } from "./types";

export type LoginOption = { id: string; name: string; role: Role; position: string | null };

/**
 * Přihlašování za rozhraním: teď ukázkové (výběr uživatele + společné heslo),
 * později Supabase Auth (`app_users.auth_user_id`).
 */
export interface AuthProvider {
  readonly enabled: boolean;
  readonly reason?: string;
  loginOptions(db: AppDb): Promise<LoginOption[]>;
  /** Vrátí id uživatele, nebo null při špatných údajích. */
  signIn(db: AppDb, input: { userId: string; password: string }): Promise<string | null>;
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export const demoAuthProvider: AuthProvider = {
  get enabled() {
    return isDemo() && Boolean(process.env.ADMIN_DEMO_PASSWORD);
  },
  get reason() {
    if (!isDemo()) return "Ukázkové přihlášení funguje jen s DEMO_MODE=true.";
    if (!process.env.ADMIN_DEMO_PASSWORD) return "Administrace je vypnutá: nastavte ADMIN_DEMO_PASSWORD v .env.local.";
    return undefined;
  },
  async loginOptions(db) {
    const rows = await db
      .select({ id: appUsers.id, first: appUsers.firstName, last: appUsers.lastName, role: appUsers.role, position: appUsers.position })
      .from(appUsers)
      .where(eq(appUsers.active, true))
      .orderBy(asc(appUsers.role), asc(appUsers.lastName));
    return rows.map((r) => ({ id: r.id, name: `${r.first} ${r.last}`, role: r.role as Role, position: r.position }));
  },
  async signIn(db, { userId, password }) {
    const expected = process.env.ADMIN_DEMO_PASSWORD;
    if (!this.enabled || !expected || !safeEqual(password, expected)) return null;
    const [u] = await db
      .select({ id: appUsers.id })
      .from(appUsers)
      .where(and(eq(appUsers.id, userId), eq(appUsers.active, true)))
      .limit(1);
    return u?.id ?? null;
  },
};

export const authProvider: AuthProvider = demoAuthProvider;
