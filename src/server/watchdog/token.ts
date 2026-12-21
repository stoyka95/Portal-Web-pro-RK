import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export type TokenPurpose = "confirm" | "unsubscribe";

const DEV_SECRET = "dev-only-watchdog-secret-zmente-v-env";

function secret(): string {
  const s = process.env.WATCHDOG_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === "production" && process.env.DEMO_MODE === "false") {
    throw new Error("Chybí WATCHDOG_SECRET (aspoň 16 znaků).");
  }
  return DEV_SECRET;
}

const mac = (purpose: TokenPurpose, id: string) => createHmac("sha256", secret()).update(`${purpose}:${id}`).digest("base64url").slice(0, 32);

/** Token do odkazu v e-mailu: id hledání + podpis. Bez tabulky tokenů, bez změny schématu. */
export function signToken(purpose: TokenPurpose, id: string): string {
  return `${id}.${mac(purpose, id)}`;
}

export function verifyToken(purpose: TokenPurpose, token: string | null | undefined): string | null {
  if (!token) return null;
  const [id, sig] = token.split(".");
  if (!id || !sig || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const expected = Buffer.from(mac(purpose, id));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return id;
}
