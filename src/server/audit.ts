import type { AppDb } from "@/server/db/client";
import { auditLog } from "@/server/db/generated/schema";

export type AuditEntry = {
  userId: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  diff?: Record<string, unknown> | null;
};

/** Zápis do auditu. Volá se ve stejné transakci jako samotná změna. */
export async function writeAudit(db: AppDb, e: AuditEntry) {
  await db.insert(auditLog).values({
    userId: e.userId,
    action: e.action,
    entity: e.entity,
    entityId: e.entityId ?? null,
    diff: e.diff ?? null,
  });
}

/** Rozdíl dvou objektů pro audit: jen změněná pole. */
export function diffOf<T extends Record<string, unknown>>(before: T, after: Partial<T>): Record<string, { from: unknown; to: unknown }> {
  const out: Record<string, { from: unknown; to: unknown }> = {};
  for (const [k, v] of Object.entries(after)) {
    if (v === undefined) continue;
    if (JSON.stringify(before[k] ?? null) !== JSON.stringify(v ?? null)) out[k] = { from: before[k] ?? null, to: v ?? null };
  }
  return out;
}
