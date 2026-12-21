/**
 * Při startu serverové instance začne databázi připravovat hned, ne až s prvním požadavkem.
 * Platí jen pro databázi v paměti (Vercel bez DATABASE_URL).
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.DATABASE_URL) return;
  if (!process.env.VERCEL && process.env.PGLITE_MEMORY !== "true") return;
  const { getDb } = await import("@/server/db/client");
  void getDb().catch(() => undefined);
}
