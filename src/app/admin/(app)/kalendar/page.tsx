import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { isStaffAll } from "@/server/auth/permissions";
import { brokerOptions } from "@/server/admin/properties";
import { getEvent, getFeedToken, listEvents, type CalendarEvent } from "@/server/admin/calendar";
import { EVENT_TYPES, eventStatusLabel, eventTypeLabel, type EventType } from "@/server/admin/events";
import { NotFoundError } from "@/server/auth/types";
import { createEventAction, eventResultAction, rotateFeedAction } from "./actions";
import { ActionForm } from "@/components/admin/action-form";
import { ActionButton } from "@/components/admin/quick-controls";
import { Field, PageHeader, Panel, btn, inputBase, inputClass } from "@/components/admin/ui";
import { formatDayLong, formatTime, pragueDateKey, pragueTime, pragueToday } from "@/lib/time";
import { siteUrl } from "@/lib/env";

export const metadata: Metadata = { title: "Kalendář" };

type View = "mesic" | "tyden" | "den";
type SP = { pohled?: string; datum?: string; makler?: string; udalost?: string };

const DAY_NAMES = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"];
const MONTHS = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"];

/** Kalendářní den (UTC půlnoc slouží jen jako počítadlo dnů). */
const dayKey = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
const mondayOf = (d: Date) => addDays(d, -((d.getUTCDay() + 6) % 7));

function range(view: View, anchor: Date): { days: Date[]; prev: Date; next: Date; label: string } {
  if (view === "den") return { days: [anchor], prev: addDays(anchor, -1), next: addDays(anchor, 1), label: formatDayLong(pragueTime(anchor.getUTCFullYear(), anchor.getUTCMonth() + 1, anchor.getUTCDate(), 12)) };
  if (view === "tyden") {
    const start = mondayOf(anchor);
    const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    const end = days[6]!;
    return { days, prev: addDays(anchor, -7), next: addDays(anchor, 7), label: `${start.getUTCDate()}. ${start.getUTCMonth() + 1}. – ${end.getUTCDate()}. ${end.getUTCMonth() + 1}. ${end.getUTCFullYear()}` };
  }
  const first = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1));
  const start = mondayOf(first);
  return {
    days: Array.from({ length: 42 }, (_, i) => addDays(start, i)),
    prev: new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() - 1, 1)),
    next: new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + 1, 1)),
    label: `${MONTHS[anchor.getUTCMonth()]} ${anchor.getUTCFullYear()}`,
  };
}

function EventChip({ e, href, compact }: { e: CalendarEvent; href: string; compact?: boolean }) {
  const tone = e.status === "cancelled" ? "bg-surface-muted text-muted line-through" : e.clash ? "bg-[#f8dcd3] text-[#8a2c0d]" : e.type === "viewing" ? "bg-sage text-primary-deep" : "bg-[#dde7f2] text-[#1e3a5f]";
  return (
    <Link href={href} className={`block rounded-lg px-1.5 py-0.5 text-xs leading-snug ${compact ? "truncate" : "break-words"} ${tone}`} title={`${formatTime(e.startsAt)} ${e.title}${e.clash ? " – kolize" : ""}`}>
      <span className="font-semibold">{formatTime(e.startsAt)}{e.clash ? " ⚠" : ""}</span>{compact ? " " : <br />}{e.title}
    </Link>
  );
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await getDb();
  const view: View = sp.pohled === "den" || sp.pohled === "mesic" ? sp.pohled : "tyden";
  const [ty, tm, td] = pragueToday();
  const today = new Date(Date.UTC(ty, tm - 1, td));
  const anchor = sp.datum && /^\d{4}-\d{2}-\d{2}$/.test(sp.datum) ? new Date(`${sp.datum}T00:00:00Z`) : today;
  const r = range(view, Number.isNaN(anchor.getTime()) ? today : anchor);
  const first = r.days[0]!;
  const last = r.days[r.days.length - 1]!;
  const from = pragueTime(first.getUTCFullYear(), first.getUTCMonth() + 1, first.getUTCDate());
  const to = pragueTime(last.getUTCFullYear(), last.getUTCMonth() + 1, last.getUTCDate() + 1);
  const broker = isStaffAll(user) ? sp.makler : undefined;
  const [events, brokers, token] = await Promise.all([listEvents(db, user, from, to, broker), brokerOptions(db), getFeedToken(db, user)]);
  let selected: Awaited<ReturnType<typeof getEvent>> | null = null;
  if (sp.udalost && /^[0-9a-f-]{36}$/.test(sp.udalost)) {
    try {
      selected = await getEvent(db, user, sp.udalost);
    } catch (e) {
      if (!(e instanceof NotFoundError)) throw e;
    }
  }
  const byDay = new Map<string, CalendarEvent[]>();
  for (const e of events) {
    const k = pragueDateKey(e.startsAt);
    byDay.set(k, [...(byDay.get(k) ?? []), e]);
  }
  const qs = (patch: Partial<SP>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter((e): e is [string, string] => Boolean(e[1])));
    return `/admin/kalendar?${p.toString()}`;
  };
  const clashes = events.filter((e) => e.clash).length;
  const feedUrl = `${siteUrl()}/api/kalendar/${token}.ics`;

  return (
    <>
      <PageHeader title="Kalendář" eyebrow="Prohlídky, podpisy, předání">
        {events.length} událostí v zobrazeném období{clashes ? <> · <strong className="text-[#8a2c0d]">{clashes} v kolizi</strong></> : null}
      </PageHeader>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Panel>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Link href={qs({ datum: dayKey(r.prev), udalost: undefined })} className={btn("secondary")} aria-label="Předchozí">←</Link>
            <Link href={qs({ datum: undefined, udalost: undefined })} className={btn("secondary")}>Dnes</Link>
            <Link href={qs({ datum: dayKey(r.next), udalost: undefined })} className={btn("secondary")} aria-label="Další">→</Link>
            <h2 className="ml-1 font-serif text-xl capitalize text-ink">{r.label}</h2>
            <span className="ml-auto flex gap-1">
              {(["den", "tyden", "mesic"] as const).map((v) => (
                <Link key={v} href={qs({ pohled: v, udalost: undefined })} aria-current={view === v ? "page" : undefined} className="rounded-full border border-line px-3 py-1.5 text-sm aria-[current=page]:bg-primary aria-[current=page]:text-on-primary">
                  {v === "den" ? "Den" : v === "tyden" ? "Týden" : "Měsíc"}
                </Link>
              ))}
            </span>
            {isStaffAll(user) ? (
              <form className="w-full sm:w-auto">
                <input type="hidden" name="pohled" value={view} />
                {sp.datum ? <input type="hidden" name="datum" value={sp.datum} /> : null}
                <label className="flex gap-2 text-sm"><span className="sr-only">Makléř</span>
                  <select name="makler" defaultValue={sp.makler ?? ""} className={inputBase}>
                    <option value="">všichni makléři</option>
                    {brokers.map((b) => <option key={b.id} value={b.id}>{b.first} {b.last}</option>)}
                  </select>
                  <button className={btn("secondary")}>Zobrazit</button>
                </label>
              </form>
            ) : null}
          </div>

          {view === "mesic" ? (
            <div className="grid grid-cols-7 gap-px overflow-hidden rounded-2xl border border-line bg-line text-sm">
              {DAY_NAMES.map((d) => <div key={d} className="bg-surface-muted px-2 py-1 text-xs font-semibold text-muted">{d}</div>)}
              {r.days.map((d) => {
                const k = dayKey(d);
                const list = byDay.get(k) ?? [];
                const other = d.getUTCMonth() !== r.days[15]!.getUTCMonth();
                return (
                  <div key={k} className={`min-h-24 bg-surface p-1 ${other ? "opacity-50" : ""}`}>
                    <Link href={qs({ pohled: "den", datum: k })} className={`mb-1 inline-block rounded-full px-1.5 text-xs ${k === dayKey(today) ? "bg-primary text-on-primary" : "text-muted"}`}>{d.getUTCDate()}</Link>
                    <div className="space-y-0.5">
                      {list.slice(0, 3).map((e) => <EventChip key={e.id} e={e} compact href={qs({ udalost: e.id })} />)}
                      {list.length > 3 ? <Link href={qs({ pohled: "den", datum: k })} className="block text-xs text-muted">+{list.length - 3} další</Link> : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className={`grid gap-2 ${view === "tyden" ? "md:grid-cols-7" : ""}`}>
              {r.days.map((d, i) => {
                const k = dayKey(d);
                const list = byDay.get(k) ?? [];
                return (
                  <section key={k} aria-label={k} className={`rounded-2xl border p-2 ${k === dayKey(today) ? "border-primary" : "border-line"}`}>
                    <h3 className="mb-2 text-xs font-semibold text-muted">
                      <Link href={qs({ pohled: "den", datum: k })}>{DAY_NAMES[i % 7] && view === "tyden" ? `${DAY_NAMES[i]} ${d.getUTCDate()}. ${d.getUTCMonth() + 1}.` : `${d.getUTCDate()}. ${d.getUTCMonth() + 1}.`}</Link>
                    </h3>
                    <div className="space-y-1">
                      {list.map((e) => (
                        <div key={e.id}>
                          <EventChip e={e} href={qs({ udalost: e.id })} />
                          {view === "den" || !isStaffAll(user) ? null : <span className="block truncate px-1.5 text-[11px] text-muted">{e.brokerName}</span>}
                          {view === "den" ? <p className="px-1.5 text-xs text-muted">{formatTime(e.startsAt)}–{formatTime(e.endsAt)} · {e.brokerName}{e.location ? ` · ${e.location}` : ""} · {eventStatusLabel[e.status] ?? e.status}</p> : null}
                        </div>
                      ))}
                      {list.length === 0 ? <p className="text-xs text-muted">—</p> : null}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </Panel>

        <aside className="space-y-4">
          {selected ? (
            <Panel title={selected.event.title} actions={<Link href={qs({ udalost: undefined })} className="text-sm text-muted hover:text-ink" aria-label="Zavřít">✕</Link>}>
              <p className="text-sm text-muted">
                {eventTypeLabel[selected.event.type as EventType] ?? selected.event.type} · {formatDayLong(selected.event.startsAt)} {formatTime(selected.event.startsAt)}–{formatTime(selected.event.endsAt)}
              </p>
              {selected.property ? <p className="mt-1 text-sm"><Link href={`/admin/nabidky/${selected.property.id}`} className="text-primary hover:underline">{selected.property.refCode} · {selected.property.title}</Link></p> : null}
              {selected.attendees.length ? (
                <ul className="mt-2 text-sm">
                  {selected.attendees.map((a) => <li key={a.id}><Link href={`/admin/kontakty/${a.id}`} className="text-primary hover:underline">{a.companyName ?? `${a.firstName ?? ""} ${a.lastName ?? ""}`}</Link>{a.phone ? ` · ${a.phone}` : ""}</li>)}
                </ul>
              ) : null}
              <ActionForm key={selected.event.id} action={eventResultAction.bind(null, selected.event.id)} className="mt-3 space-y-3" submitLabel="Uložit výsledek">
                <Field label="Stav">
                  <select name="status" defaultValue={selected.event.status} className={inputClass}>
                    {Object.entries(eventStatusLabel).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                </Field>
                <Field label="Zpětná vazba" hint="Např. dojem zájemce, námitky, další krok.">
                  <textarea name="feedback" rows={3} defaultValue={selected.event.feedback ?? ""} className={inputClass} />
                </Field>
              </ActionForm>
            </Panel>
          ) : null}

          <Panel title="Nová událost">
            <ActionForm action={createEventAction} submitLabel="Přidat do kalendáře" resetOnSuccess labels={{ title: "Název", startsAt: "Začátek", endsAt: "Konec" }}>
              <Field label="Typ">
                <select name="type" defaultValue="meeting" className={inputClass}>
                  {EVENT_TYPES.map((t) => <option key={t} value={t}>{eventTypeLabel[t]}</option>)}
                </select>
              </Field>
              <Field label="Název"><input name="title" required minLength={3} className={inputClass} /></Field>
              <div className="grid grid-cols-3 gap-2">
                <Field label="Den" className="col-span-3"><input type="date" name="date" defaultValue={sp.datum ?? dayKey(today)} className={inputClass} /></Field>
                <Field label="Čas"><input type="time" name="time" defaultValue="10:00" step={900} className={inputClass} /></Field>
                <Field label="Délka (min)" className="col-span-2"><input type="number" name="minutes" defaultValue={60} min={15} max={600} step={15} className={inputClass} /></Field>
              </div>
              <Field label="Místo"><input name="location" className={inputClass} /></Field>
              {isStaffAll(user) ? (
                <Field label="Makléř">
                  <select name="brokerId" defaultValue={sp.makler ?? ""} className={inputClass}>
                    <option value="">já</option>
                    {brokers.map((b) => <option key={b.id} value={b.id}>{b.first} {b.last}</option>)}
                  </select>
                </Field>
              ) : null}
              <label className="flex items-center gap-2 text-xs text-muted"><input type="checkbox" name="allowCollision" /> Povolit i při kolizi</label>
            </ActionForm>
          </Panel>

          <Panel title="Odběr do telefonu (iCal)">
            <p className="text-sm text-muted">Přidejte si svůj kalendář do Google, Apple nebo Outlook kalendáře. Odkaz je soukromý – kdo ho zná, vidí vaše termíny.</p>
            <input readOnly value={feedUrl} aria-label="Adresa odběru" className={`${inputClass} mt-2 font-mono text-xs`} />
            <div className="mt-2"><ActionButton action={rotateFeedAction} confirm="Starý odkaz přestane fungovat. Pokračovat?">Vydat nový odkaz</ActionButton></div>
          </Panel>
        </aside>
      </div>
    </>
  );
}
