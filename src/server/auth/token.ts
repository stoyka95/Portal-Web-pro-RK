import { createHmac, timingSafeEqual } from "node:crypto";
import { isDemo } from "@/lib/env";

const DEV_SECRET = "rk-dev-only-session-secret-do-not-use";
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 16) return s;
  if (!isDemo() && process.env.NODE_ENV === "production") throw new Error("Chybí AUTH_SECRET (aspoň 16 znaků).");
  return DEV_SECRET;
}

const sign = (payload: string) => createHmac("sha256", secret()).update(`session:${payload}`).digest("base64url");

/** Hodnota cookie: `<userId>.<expirace ms>.<podpis>` */
export function createSessionToken(userId: string, now = Date.now()): string {
  const payload = `${userId}.${now + SESSION_TTL_MS}`;
  return `${payload}.${sign(payload)}`;
}

export function readSessionToken(token: string | undefined, now = Date.now()): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userId, exp, sig] = parts as [string, string, string];
  const expected = Buffer.from(sign(`${userId}.${exp}`));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (!/^\d+$/.test(exp) || Number(exp) < now) return null;
  return userId;
}
