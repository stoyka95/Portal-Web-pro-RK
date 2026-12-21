import { z } from "zod";

/** FormData → prostý objekt; prázdné řetězce = null, opakované klíče = pole. */
export function formToObject(fd: FormData, arrays: string[] = []): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of new Set(fd.keys())) {
    if (key.startsWith("$ACTION")) continue;
    if (arrays.includes(key)) {
      out[key] = fd.getAll(key).map(String);
      continue;
    }
    const v = fd.get(key);
    if (typeof v !== "string") continue;
    const t = v.trim();
    out[key] = t === "" ? null : t;
  }
  return out;
}

/** Číslo z formuláře: "7 450 000" i "7450000" → 7450000; prázdné → null. */
export const zNumber = (opts: { min?: number; max?: number; int?: boolean } = {}) =>
  z.preprocess(
    (v) => {
      if (v === null || v === undefined || v === "") return null;
      if (typeof v === "number") return v;
      const n = Number(String(v).replace(/\s|\u00a0/g, "").replace(",", "."));
      return Number.isFinite(n) ? n : v;
    },
    (() => {
      let n = z.number({ error: "Zadejte číslo." });
      if (opts.int ?? true) n = n.int("Zadejte celé číslo.");
      if (opts.min !== undefined) n = n.min(opts.min, `Nejméně ${opts.min}.`);
      if (opts.max !== undefined) n = n.max(opts.max, `Nejvýše ${opts.max}.`);
      return n.nullable();
    })(),
  );

/** Zaškrtávací pole: přítomné „on“ → true, jinak false. */
export const zCheckbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

/** Tři stavy (ano / ne / neuvedeno) ze selectu. */
export const zTriState = z.preprocess((v) => (v === "yes" ? true : v === "no" ? false : null), z.boolean().nullable());

export type ActionResult<T = void> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; message: string; errors?: Record<string, string> };

export function zodErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    out[key] ??= issue.message;
  }
  return out;
}
