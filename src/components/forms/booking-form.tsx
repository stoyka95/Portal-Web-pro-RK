"use client";

import { useActionState, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { bookingAction } from "@/app/(web)/actions";
import { initialFormState } from "@/server/forms/schemas";
import { TZ, formatDayLong, formatTime, pragueDateKey } from "@/lib/time";
import { Consents, FormMessage, Honeypot, SubmitButton, SuccessCard } from "./form-ui";
import { PersonFields } from "./person-fields";

type Load = { state: "loading" } | { state: "error" } | { state: "ready"; slots: string[] };

const part = (iso: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("cs-CZ", { timeZone: TZ, ...opts }).format(new Date(iso));
const hourOf = (iso: string) => Number(part(iso, { hour: "numeric", hourCycle: "h23" }));

/** Rezervace prohlídky ve třech krocích: den → čas → kontakt. Vybraný termín je vždy vidět. */
export function BookingForm({ slug }: { slug: string }) {
  const [state, action] = useActionState(bookingAction, initialFormState);
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(state.values?.start ?? null);
  const [reloadKey, setReloadKey] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const measure = () => {
    const el = strip.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 12, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 12 });
  };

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

  // Po načtení termínů zjisti, jestli jde pás dní posunout.
  useEffect(() => {
    const id = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(id);
  }, [load]);

  const byDay = useMemo(() => {
    const map = new Map<string, string[]>();
    if (load.state !== "ready") return map;
    for (const s of load.slots) {
      const key = pragueDateKey(s);
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    return map;
  }, [load]);
  const days = [...byDay.keys()];
  const activeDay = day && byDay.has(day) ? day : (days[0] ?? null);
  const slots = activeDay ? (byDay.get(activeDay) ?? []) : [];
  const chosen = slot && load.state === "ready" && load.slots.includes(slot) ? slot : null;

  if (state.status === "ok") return <SuccessCard state={state} />;

  const scroll = (dir: 1 | -1) => strip.current?.scrollBy({ left: dir * strip.current.clientWidth * 0.8, behavior: "smooth" });
  const morning = slots.filter((s) => hourOf(s) < 12);
  const afternoon = slots.filter((s) => hourOf(s) >= 12);

  return (
    <form action={action} className="relative space-y-6" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <Honeypot />
      <fieldset className="min-w-0">
        <Step n={1}>Vyberte den</Step>
        {load.state === "loading" ? (
          <div className="flex gap-2" aria-busy="true" aria-label="Načítám termíny">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="h-[4.75rem] w-16 shrink-0 animate-pulse rounded-2xl bg-sand" />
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
          <p className="rounded-2xl bg-surface-muted p-4 text-sm text-muted">
            V nejbližších dnech nejsou volné termíny. Přepněte prosím na <strong>Dotaz</strong> a domluvíme se individuálně.
          </p>
        ) : (
          <div className="relative">
            <div ref={strip} onScroll={measure} className="-mx-1 flex snap-x gap-2 overflow-x-auto scroll-smooth px-1 pt-1 pb-2 [scrollbar-width:none]" role="tablist" aria-label="Dny">
              {days.map((d) => {
                const first = byDay.get(d)![0];
                const on = d === activeDay;
                return (
                  <button
                    key={d}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    aria-label={`${formatDayLong(first)}, ${byDay.get(d)!.length} volných termínů`}
                    onClick={() => setDay(d)}
                    className={`flex w-16 shrink-0 cursor-pointer snap-start flex-col items-center rounded-2xl py-2.5 ring-1 transition-colors ${
                      on ? "bg-ink text-surface ring-ink" : "bg-surface ring-line hover:ring-ink/40"
                    }`}
                  >
                    <span className={`text-[11px] font-medium uppercase ${on ? "text-surface/70" : "text-muted"}`}>{part(first, { weekday: "short" })}</span>
                    <span className="text-xl leading-tight font-semibold">{part(first, { day: "numeric" })}</span>
                    <span className={`text-[11px] ${on ? "text-surface/70" : "text-muted"}`}>{part(first, { month: "short" })}</span>
                  </button>
                );
              })}
            </div>
            {days.length > 4 && !edges.start ? (
              <div className="pointer-events-none absolute inset-y-1 -left-1 flex items-center">
                <button
                  type="button"
                  onClick={() => scroll(-1)}
                  aria-label="Předchozí dny"
                  className="pointer-events-auto grid size-8 cursor-pointer place-items-center rounded-full bg-surface shadow-card ring-1 ring-line hover:ring-ink/40"
                >
                  <Chevron flip />
                </button>
                <span className="h-full w-8 bg-gradient-to-r from-surface to-transparent" />
              </div>
            ) : null}
            {days.length > 4 && !edges.end ? (
              <div className="pointer-events-none absolute inset-y-1 -right-1 flex items-center">
                <span className="h-full w-8 bg-gradient-to-l from-surface to-transparent" />
                <button
                  type="button"
                  onClick={() => scroll(1)}
                  aria-label="Další dny"
                  className="pointer-events-auto grid size-8 cursor-pointer place-items-center rounded-full bg-surface shadow-card ring-1 ring-line hover:ring-ink/40"
                >
                  <Chevron />
                </button>
              </div>
            ) : null}
          </div>
        )}
      </fieldset>

      {load.state === "ready" && days.length ? (
        <fieldset className="min-w-0">
          <Step n={2}>Vyberte čas</Step>
          {[
            ["Dopoledne", morning],
            ["Odpoledne", afternoon],
          ].map(([label, list]) =>
            (list as string[]).length ? (
              <div key={label as string} className="mb-3 last:mb-0">
                <p className="mb-1.5 text-xs font-medium text-muted">{label as string}</p>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2">
                  {(list as string[]).map((s) => (
                    <label key={s} className="cursor-pointer">
                      <input type="radio" name="start" value={s} required className="peer sr-only" checked={chosen === s} onChange={() => setSlot(s)} />
                      <span className="block rounded-xl bg-surface py-2.5 text-center text-sm font-medium ring-1 ring-line transition-colors peer-checked:bg-primary peer-checked:text-on-primary peer-checked:ring-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary hover:ring-ink/40">
                        {formatTime(s)}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ) : null,
          )}
          {state.errors?.start ? <p className="mt-2 text-sm text-danger">{state.errors.start}</p> : null}
        </fieldset>
      ) : null}

      {chosen ? (
        <p aria-live="polite" className="flex items-center gap-3 rounded-2xl bg-primary-soft px-4 py-3 text-sm text-primary">
          <svg viewBox="0 0 20 20" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="3" y="4" width="14" height="13" rx="2" />
            <path d="M3 8h14M7 2.5v3M13 2.5v3" strokeLinecap="round" />
          </svg>
          <span>
            <span className="block text-xs opacity-80">Vybraný termín</span>
            <strong className="font-semibold">
              {formatDayLong(chosen)}, {formatTime(chosen)}
            </strong>
          </span>
        </p>
      ) : null}

      <fieldset className="min-w-0 space-y-4">
        <Step n={3}>Vaše kontaktní údaje</Step>
        <PersonFields state={state} />
        <Consents state={state} />
      </fieldset>
      <FormMessage state={state} />
      <SubmitButton className="w-full">{chosen ? `Rezervovat na ${formatTime(chosen)}` : "Rezervovat prohlídku"}</SubmitButton>
      <p className="text-xs text-muted">Termín je předběžný. Makléř ho potvrdí e-mailem spolu s přesnou adresou.</p>
    </form>
  );
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <legend className="mb-3 flex items-center gap-2 text-sm font-semibold">
      <span aria-hidden="true" className="grid size-6 place-items-center rounded-full bg-ink text-xs text-surface">
        {n}
      </span>
      {children}
    </legend>
  );
}

function Chevron({ flip = false }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 20 20" className={`size-4 ${flip ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M8 5l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
