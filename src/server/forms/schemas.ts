import { z } from "zod";

const phone = z
  .string()
  .trim()
  .max(30)
  .regex(/^[+0-9 ()-]*$/, "Telefon může obsahovat jen číslice, mezery a znak +.")
  .optional()
  .or(z.literal(""));

export const personFields = {
  name: z.string().trim().min(2, "Vyplňte prosím jméno.").max(100, "Jméno je příliš dlouhé."),
  email: z.email("Zkontrolujte prosím e-mail.").trim().max(200),
  phone,
  marketing: z.boolean(),
};

export const inquirySchema = z.object({
  ...personFields,
  slug: z.string().trim().min(1).max(200),
  message: z.string().trim().min(5, "Napište nám prosím pár slov.").max(2000, "Zpráva je příliš dlouhá."),
});

export const contactSchema = z.object({
  ...personFields,
  message: z.string().trim().min(5, "Napište nám prosím pár slov.").max(2000, "Zpráva je příliš dlouhá."),
});

export const valuationSchema = z.object({
  ...personFields,
  phone: z.string().trim().min(9, "Pro odhad potřebujeme telefon.").max(30).regex(/^[+0-9 ()-]*$/, "Telefon může obsahovat jen číslice, mezery a znak +."),
  category: z.enum(["flat", "house", "land", "commercial", "other"], "Vyberte typ nemovitosti."),
  city: z.string().trim().min(2, "Vyplňte obec nebo městskou část.").max(100),
  area: z.coerce.number<string>().int().min(1, "Plocha musí být kladné číslo.").max(100000).optional(),
  message: z.string().trim().max(2000, "Zpráva je příliš dlouhá.").optional().or(z.literal("")),
});

export const bookingSchema = z.object({
  ...personFields,
  slug: z.string().trim().min(1).max(200),
  start: z.iso.datetime({ offset: true, message: "Vyberte prosím termín." }),
  message: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const watchdogSchema = z.object({
  email: personFields.email,
  frequency: z.enum(["instant", "daily", "weekly"]),
  offerType: z.enum(["sale", "rent"]),
  category: z.enum(["flat", "house", "land", "commercial", "other"]).optional(),
  city: z.string().trim().max(100).optional(),
  priceMax: z.number().int().positive().max(1_000_000_000).optional(),
  dispositions: z.array(z.string().max(10)).max(20),
});

export type FieldErrors = Record<string, string>;

export type FormState = {
  status: "idle" | "ok" | "error";
  message?: string;
  errors?: FieldErrors;
  /** Při chybě se vrátí vyplněné hodnoty, aby je uživatel nemusel psát znovu. */
  values?: Record<string, string>;
};

export const initialFormState: FormState = { status: "idle" };

export function issuesToErrors(issues: readonly { path: readonly PropertyKey[]; message: string }[]): FieldErrors {
  const out: FieldErrors = {};
  for (const i of issues) {
    const key = String(i.path[0] ?? "form");
    if (!out[key]) out[key] = i.message;
  }
  return out;
}
