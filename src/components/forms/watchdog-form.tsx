"use client";

import Link from "next/link";
import { useActionState } from "react";
import { watchdogAction, type WatchdogState } from "@/app/(web)/actions";
import { DISPOSITIONS } from "@/lib/filters";
import { categoryPlural, type Category } from "@/lib/labels";
import { Consents, FormMessage, Honeypot, SelectField, SubmitButton, SuccessCard, TextField } from "./form-ui";

export type WatchdogDefaults = { nabidka?: string; typ?: string; mesto?: string; cena_do?: string; dispozice?: string };

const CATEGORIES: Category[] = ["flat", "house", "land", "commercial"];

export function WatchdogForm({ cities, defaults }: { cities: string[]; defaults: WatchdogDefaults }) {
  const [state, action] = useActionState<WatchdogState, FormData>(watchdogAction, { status: "idle", values: { ...defaults } });
  if (state.status === "ok")
    return (
      <SuccessCard state={state}>
        {state.demoConfirmUrl ? (
          <p className="mt-4 rounded-2xl bg-surface p-3 text-xs">
            DEMO: e-maily neodcházejí. Potvrzení si vyzkoušejte{" "}
            <Link href={state.demoConfirmUrl} className="font-semibold text-primary underline">
              tímto odkazem z e-mailu
            </Link>
            .
          </p>
        ) : null}
      </SuccessCard>
    );
  const v = state.values ?? {};
  const selected = (v.dispozice ?? "").split(",");
  return (
    <form action={action} className="relative space-y-5" noValidate>
      <Honeypot />
      <fieldset className="inline-flex gap-1 rounded-full bg-surface-muted p-1 ring-1 ring-line">
        <legend className="sr-only">Typ nabídky</legend>
        {[
          { v: "prodej", l: "Koupě" },
          { v: "pronajem", l: "Pronájem" },
        ].map((o) => (
          <label key={o.v} className="cursor-pointer">
            <input type="radio" name="nabidka" value={o.v} defaultChecked={(v.nabidka ?? "prodej") === o.v} className="peer sr-only" />
            <span className="inline-block rounded-full px-5 py-2 text-sm font-semibold text-muted peer-checked:bg-primary peer-checked:text-on-primary peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
              {o.l}
            </span>
          </label>
        ))}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField label="Typ" name="typ" state={state}>
          <option value="">Vše</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {categoryPlural[c]}
            </option>
          ))}
        </SelectField>
        <SelectField label="Město" name="mesto" state={state}>
          <option value="">Kdekoli</option>
          {cities.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </SelectField>
        <TextField label="Cena do (Kč)" name="cena_do" state={state} inputMode="numeric" placeholder="nepovinné" />
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Dispozice bytu (nepovinné)</legend>
        <div className="flex flex-wrap gap-2">
          {DISPOSITIONS.map((d) => (
            <label key={d} className="cursor-pointer">
              <input type="checkbox" name="dispozice" value={d} defaultChecked={selected.includes(d)} className="peer sr-only" />
              <span className="inline-block rounded-full bg-surface-muted px-3 py-1.5 text-sm ring-1 ring-line peer-checked:bg-primary peer-checked:text-on-primary peer-checked:ring-primary peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
                {d}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="E-mail" name="email" type="email" state={state} autoComplete="email" required />
        <SelectField label="Jak často posílat" name="frequency" state={state}>
          <option value="daily">Jednou denně</option>
          <option value="instant">Hned, jak se objeví</option>
          <option value="weekly">Jednou týdně</option>
        </SelectField>
      </div>
      <Consents state={state} marketing={false} />
      <FormMessage state={state} />
      <SubmitButton>Nastavit hlídacího psa</SubmitButton>
      <p className="text-xs text-muted">Pošleme vám potvrzovací e-mail (dvojí potvrzení). Odhlásit se můžete jedním klikem v každém e-mailu.</p>
    </form>
  );
}
