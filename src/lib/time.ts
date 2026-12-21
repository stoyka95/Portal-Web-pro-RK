export const TZ = "Europe/Prague";

/** Posun časové zóny v ms pro daný okamžik (Praha: +1 h / +2 h v létě). */
function offsetAt(ts: number, tz = TZ): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ts));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(ts / 1000) * 1000;
}

/** Místní čas v Praze → okamžik (Date). */
export function pragueTime(y: number, m: number, d: number, h = 0, min = 0): Date {
  const guess = Date.UTC(y, m - 1, d, h, min);
  let ts = guess - offsetAt(guess);
  ts = guess - offsetAt(ts);
  return new Date(ts);
}

/** Dnešní datum v Praze jako [rok, měsíc, den]. */
export function pragueToday(now = new Date()): [number, number, number] {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" })
    .format(now)
    .split("-")
    .map(Number);
  return [y ?? 1970, m ?? 1, d ?? 1];
}

export const formatTime = (iso: string | Date) =>
  new Intl.DateTimeFormat("cs-CZ", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

export const formatDayLong = (iso: string | Date) =>
  new Intl.DateTimeFormat("cs-CZ", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(new Date(iso));

export const formatDateTime = (iso: string | Date) =>
  new Intl.DateTimeFormat("cs-CZ", { timeZone: TZ, day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/** Datum a čas z formuláře (pražský čas) → ISO s posunem; bez data null. */
export function localToIso(date: unknown, time: unknown, fallback: [number, number] = [9, 0]): string | null {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const [hh, mm] = typeof time === "string" && /^\d{2}:\d{2}$/.test(time) ? (time.split(":").map(Number) as [number, number]) : fallback;
  return pragueTime(y, m, d, hh, mm).toISOString();
}

/** Datum v Praze jako RRRR-MM-DD. */
export const pragueDateKey = (iso: string | Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));

/** Datum (YYYY-MM-DD v Praze) posunuté o daný počet dní od dneška; záporné = do minulosti. */
export const pragueDayOffset = (days: number, now = new Date()) => pragueDateKey(new Date(now.getTime() + days * 86_400_000));
