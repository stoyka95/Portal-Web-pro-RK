import "server-only";
import { z } from "zod";
import { ForbiddenError, NotFoundError } from "@/server/auth/types";
import { ConstraintError } from "./properties";
import { CollisionError } from "./events";
import { zodErrors, type ActionResult } from "./form-data";

/** Společné zpracování chyb serverových akcí administrace → srozumitelná zpráva. */
export async function runAction<T>(fn: () => Promise<T>, success?: string): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { ok: true, message: success, data };
  } catch (e) {
    if (e instanceof z.ZodError) return { ok: false, message: "Zkontrolujte zvýrazněná pole.", errors: zodErrors(e) };
    if (e instanceof ForbiddenError || e instanceof NotFoundError || e instanceof ConstraintError || e instanceof CollisionError) {
      return { ok: false, message: e.message };
    }
    // Přesměrování a notFound z Next.js musí projít dál.
    if (e instanceof Error && "digest" in e) throw e;
    console.error(e);
    return { ok: false, message: "Něco se nepovedlo. Zkuste to prosím znovu." };
  }
}
