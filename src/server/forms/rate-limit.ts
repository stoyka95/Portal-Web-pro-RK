import "server-only";

/**
 * Jednoduché omezení četnosti v paměti procesu (okno + počet).
 * Na více instancích je to jen orientační; ostrý provoz → Redis/Upstash za stejným rozhraním.
 */
const hits = new Map<string, number[]>();

export function rateLimit(key: string, limit = 5, windowMs = 10 * 60_000): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return true;
}

export function resetRateLimit() {
  hits.clear();
}
