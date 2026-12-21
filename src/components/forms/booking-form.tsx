"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { bookingAction } from "@/app/(web)/actions";
import { initialFormState } from "@/server/forms/schemas";
import { formatDayLong, formatTime } from "@/lib/time";
import { Consents, FormMessage, Honeypot, SubmitButton, SuccessCard } from "./form-ui";
import { PersonFields } from "./person-fields";

type Load = { state: "loading" } | { state: "error" } | { state: "ready"; slots: string[] };

export function BookingForm({ slug }: { slug: string }) {
  const [state, action] = useActionState(bookingAction, initialFormState);
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [day, setDay] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    fetch(`/api/terminy?nabidka=${encodeURIComponent(slug)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { slots: string[] }) => alive && setLoad({ state: "ready", slots: d.slots }))
      .catch(() => alive && setLoad({ state: "error" }));
    return () => {
      alive = false;
    };
  }, [slug, reloadKey, state.errors?.start]);

  const byDay = useMemo(() => {
    const map = new Map<string, string[]>();
    if (load.state !== "ready") return map;
    for (const s of load.slots) {
      const key = formatDayLong(s);
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    return map;
  }, [load]);
  const days = [...byDay.keys()];
  const activeDay = day && byDay.has(day) ? day : (days[0] ?? null);

  if (state.status === "ok") return <SuccessCard state={state} />;

  return (
    <form action={action} className="relative space-y-5" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <Honeypot />
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Vyberte den a čas</legend>
        {load.state === "loading" ? (
          <div className="grid grid-cols-3 gap-2" aria-busy="true" aria-label="Načítám termíny">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="h-10 animate-pulse rounded-full bg-sand" />
            ))}
          </div>
        ) : load.state === "error" ? (
          <p className="rounded-2xl bg-danger/10 p-3 text-sm text-danger">
            Termíny se nepodařilo načíst.{" "}
            <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="cursor-pointer font-semibold underline">
              Zkusit znovu
            </button>
          </p>
        ) : days.length === 0 ? (
          <p className="rounded-2xl bg-surface-muted p-3 text-sm text-muted">V nejbližších dnech nejsou volné termíny. Napište nám prosím dotaz a domluvíme se.</p>
        ) : (
          <>
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2" role="tablist" aria-label="Dny">
              {days.map((d) => (
                <button
                  key={d}
                  type="button"
                  role="tab"
                  aria-selected={d === activeDay}
                  onClick={() => setDay(d)}
                  className={`shrink-0 cursor-pointer rounded-2xl px-3 py-2 text-left text-xs leading-tight ring-1 transition-colors ${
                    d === activeDay ? "bg-primary text-on-primary ring-primary" : "bg-surface-muted ring-line hover:ring-primary"
                  }`}
                >
                  <span className="block capitalize">{d.split(" ")[0]}</span>
                  <span className="block font-semibold">{d.split(" ").slice(1).join(" ")}</span>
                </button>
              ))}
            </div>
            {days.map((d) => (
              <div key={d} role="tabpanel" hidden={d !== activeDay} className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {(byDay.get(d) ?? []).map((s) => (
                  <label key={s} className="cursor-pointer">
                    <input type="radio" name="start" value={s} required className="peer sr-only" defaultChecked={state.values?.start === s} />
                    <span className="block rounded-full bg-surface-muted py-2 text-center text-sm ring-1 ring-line transition-colors peer-checked:bg-primary peer-checked:text-on-primary peer-checked:ring-primary peer-focus-visible:outline-2 peer-focus-visible:outline-primary hover:ring-primary">
                      {formatTime(s)}
                    </span>
                  </label>
                ))}
              </div>
            ))}
          </>
        )}
        {state.errors?.start ? <p className="mt-2 text-sm text-danger">{state.errors.start}</p> : null}
      </fieldset>
      <PersonFields state={state} />
      <Consents state={state} />
      <FormMessage state={state} />
      <SubmitButton className="w-full">Rezervovat prohlídku</SubmitButton>
      <p className="text-xs text-muted">Termín je předběžný, makléř ho potvrdí e-mailem spolu s přesnou adresou.</p>
    </form>
  );
}
