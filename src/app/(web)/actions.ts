"use server";

import { headers } from "next/headers";
import { getDb } from "@/server/db/client";
import { rateLimit } from "@/server/forms/rate-limit";
import {
  bookingSchema,
  contactSchema,
  inquirySchema,
  issuesToErrors,
  valuationSchema,
  watchdogSchema,
  type FormState,
} from "@/server/forms/schemas";
import { submitBooking, submitContact, submitInquiry, submitValuation } from "@/server/forms/submit";
import { SlotInvalidError, SlotTakenError } from "@/server/booking/slots";
import { createSavedSearch } from "@/server/watchdog/service";
import { isDemo } from "@/lib/env";
import { DISPOSITIONS } from "@/lib/filters";
import { confirmPath } from "@/server/watchdog/service";

const OK_SENT: FormState = { status: "ok", message: "Děkujeme, zprávu jsme přijali. Ozveme se vám nejpozději další pracovní den." };

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : "";
};

/** Honeypot + omezení četnosti. Vrací stav k vrácení, nebo null = pokračuj. */
async function guard(fd: FormData, form: string): Promise<FormState | null> {
  // Pole „web“ je pro lidi skryté; vyplní ho jen robot. Tváříme se, že vše prošlo.
  if (str(fd, "web")) return OK_SENT;
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  if (!rateLimit(`${form}:${ip}`)) return { status: "error", message: "Odeslali jste toho za krátkou dobu příliš. Zkuste to prosím za pár minut, nebo nám zavolejte." };
  return null;
}

const person = (fd: FormData) => ({
  name: str(fd, "name"),
  email: str(fd, "email"),
  phone: str(fd, "phone"),
  marketing: fd.get("marketing") === "on",
});

const failed = (): FormState => ({ status: "error", message: "Odeslání se nepovedlo. Zkuste to prosím znovu, nebo nám zavolejte." });

async function inquiryImpl(_prev: FormState, fd: FormData): Promise<FormState> {
  const blocked = await guard(fd, "inquiry");
  if (blocked) return blocked;
  const parsed = inquirySchema.safeParse({ ...person(fd), slug: str(fd, "slug"), message: str(fd, "message") });
  if (!parsed.success) return { status: "error", message: "Zkontrolujte prosím zvýrazněná pole.", errors: issuesToErrors(parsed.error.issues) };
  try {
    const res = await submitInquiry(await getDb(), parsed.data);
    if (!res.ok) return { status: "error", message: res.message };
    return { status: "ok", message: "Děkujeme, dotaz jsme předali makléři. Ozve se vám nejpozději další pracovní den." };
  } catch (e) {
    console.error("inquiryAction", e);
    return failed();
  }
}

async function contactImpl(_prev: FormState, fd: FormData): Promise<FormState> {
  const blocked = await guard(fd, "contact");
  if (blocked) return blocked;
  const parsed = contactSchema.safeParse({ ...person(fd), message: str(fd, "message") });
  if (!parsed.success) return { status: "error", message: "Zkontrolujte prosím zvýrazněná pole.", errors: issuesToErrors(parsed.error.issues) };
  try {
    await submitContact(await getDb(), parsed.data);
    return OK_SENT;
  } catch (e) {
    console.error("contactAction", e);
    return failed();
  }
}

async function valuationImpl(_prev: FormState, fd: FormData): Promise<FormState> {
  const blocked = await guard(fd, "valuation");
  if (blocked) return blocked;
  const area = str(fd, "area").replace(/\s/g, "");
  const parsed = valuationSchema.safeParse({
    ...person(fd),
    category: str(fd, "category") || undefined,
    city: str(fd, "city"),
    area: area || undefined,
    message: str(fd, "message"),
  });
  if (!parsed.success) return { status: "error", message: "Zkontrolujte prosím zvýrazněná pole.", errors: issuesToErrors(parsed.error.issues) };
  try {
    await submitValuation(await getDb(), { ...parsed.data, message: parsed.data.message || undefined });
    return { status: "ok", message: "Děkujeme. Makléř se vám ozve na telefon a odhad pošleme do dvou pracovních dnů." };
  } catch (e) {
    console.error("valuationAction", e);
    return failed();
  }
}

async function bookingImpl(_prev: FormState, fd: FormData): Promise<FormState> {
  const blocked = await guard(fd, "booking");
  if (blocked) return blocked;
  const parsed = bookingSchema.safeParse({ ...person(fd), slug: str(fd, "slug"), start: str(fd, "start"), message: str(fd, "message") });
  if (!parsed.success) return { status: "error", message: "Zkontrolujte prosím zvýrazněná pole.", errors: issuesToErrors(parsed.error.issues) };
  try {
    const res = await submitBooking(await getDb(), { ...parsed.data, message: parsed.data.message || undefined });
    if (!res.ok) return { status: "error", message: res.message };
    return { status: "ok", message: "Termín máte předběžně rezervovaný. Makléř ho potvrdí e-mailem a pošle přesnou adresu." };
  } catch (e) {
    if (e instanceof SlotTakenError || e instanceof SlotInvalidError) return { status: "error", message: e.message, errors: { start: "Vyberte prosím jiný termín." } };
    console.error("bookingAction", e);
    return failed();
  }
}

export type WatchdogState = FormState & { demoConfirmUrl?: string };

async function watchdogImpl(_prev: WatchdogState, fd: FormData): Promise<WatchdogState> {
  const blocked = await guard(fd, "watchdog");
  if (blocked) return blocked;
  const price = Number(str(fd, "cena_do").replace(/\D/g, ""));
  const dispositions = fd
    .getAll("dispozice")
    .flatMap((v) => (typeof v === "string" ? v.split(",") : []))
    .filter((d): d is (typeof DISPOSITIONS)[number] => (DISPOSITIONS as readonly string[]).includes(d));
  const parsed = watchdogSchema.safeParse({
    email: str(fd, "email"),
    frequency: str(fd, "frequency") || "daily",
    offerType: str(fd, "nabidka") === "pronajem" ? "rent" : "sale",
    category: str(fd, "typ") || undefined,
    city: str(fd, "mesto") || undefined,
    priceMax: price > 0 ? price : undefined,
    dispositions,
  });
  if (!parsed.success) return { status: "error", message: "Zkontrolujte prosím zvýrazněná pole.", errors: issuesToErrors(parsed.error.issues) };
  try {
    const { email, frequency, ...filters } = parsed.data;
    const id = await createSavedSearch(await getDb(), email, frequency, filters);
    return {
      status: "ok",
      message: "Hotovo. Poslali jsme vám e-mail s odkazem pro potvrzení – hlídání začne, až na něj kliknete.",
      demoConfirmUrl: isDemo() ? confirmPath(id) : undefined,
    };
  } catch (e) {
    console.error("watchdogAction", e);
    return failed();
  }
}

function keep<T extends FormState>(fd: FormData, state: T): T {
  if (state.status !== "error") return state;
  const values: Record<string, string> = {};
  for (const [k, v] of fd.entries()) {
    if (typeof v !== "string" || k === "web" || k.startsWith("$")) continue;
    values[k] = values[k] ? `${values[k]},${v}` : v;
  }
  return { ...state, values };
}

export async function inquiryAction(prev: FormState, fd: FormData): Promise<FormState> {
  return keep(fd, await inquiryImpl(prev, fd));
}

export async function contactAction(prev: FormState, fd: FormData): Promise<FormState> {
  return keep(fd, await contactImpl(prev, fd));
}

export async function valuationAction(prev: FormState, fd: FormData): Promise<FormState> {
  return keep(fd, await valuationImpl(prev, fd));
}

export async function bookingAction(prev: FormState, fd: FormData): Promise<FormState> {
  return keep(fd, await bookingImpl(prev, fd));
}

export async function watchdogAction(prev: WatchdogState, fd: FormData): Promise<WatchdogState> {
  return keep(fd, await watchdogImpl(prev, fd));
}
