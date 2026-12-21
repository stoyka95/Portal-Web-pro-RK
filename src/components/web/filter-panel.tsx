"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { addTransitionType, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import {
  CONDITIONS,
  CONSTRUCTIONS,
  DISPOSITIONS,
  ENERGY,
  FEATURES,
  FURNISHED,
  OWNERSHIPS,
  activeFilterCount,
  parseFilters,
  type FeatureKey,
} from "@/lib/filters";
import { plural } from "@/lib/format";
import { conditionLabel, constructionLabel, furnishedLabel, ownershipLabel } from "@/lib/labels";

type Props = { cities: string[]; showDispositions: boolean; showPets: boolean; resultCount: number };

const KEEP = ["razeni", "zobrazeni"];

/** Úprava URL: každá změna filtru se hned propíše, server přepočítá výsledky i počet v patičce okna. */
function useFilterUrl() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const push = (mutate: (p: URLSearchParams) => void) => {
    const next = new URLSearchParams(params.toString());
    mutate(next);
    next.delete("strana");
    const qs = next.toString();
    startTransition(() => {
      // Změna filtru není přechod na jinou stránku: obsah se neprolíná.
      addTransitionType("filter");
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  };
  const setValue = (key: string, value: string) => push((p) => (value ? p.set(key, value) : p.delete(key)));
  const toggle = (key: string, value: string) =>
    push((p) => {
      const current = (p.get(key) ?? "").split(",").filter(Boolean);
      const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
      if (next.length) p.set(key, next.join(","));
      else p.delete(key);
    });
  const clear = () =>
    push((p) => {
      for (const key of [...p.keys()]) if (!KEEP.includes(key)) p.delete(key);
    });
  return { params, pending, push, setValue, toggle, clear };
}

const fmt = (n: number) => n.toLocaleString("cs-CZ");
const range = (a: number | undefined, b: number | undefined, unit: string) =>
  a && b ? `${fmt(a)}–${fmt(b)} ${unit}` : a ? `od ${fmt(a)} ${unit}` : `do ${fmt(b ?? 0)} ${unit}`;

/** Tlačítko „Filtry“ + modální okno + řádek aktivních filtrů s možností je jednotlivě odebrat. */
export function FilterPanel({ cities, showDispositions, showPets, resultCount }: Props) {
  const { params, pending, push, setValue, toggle, clear } = useFilterUrl();
  const dialog = useRef<HTMLDialogElement>(null);
  const filters = parseFilters(new URLSearchParams(params.toString()));
  const count = activeFilterCount(filters);
  const selected = (key: string) => (params.get(key) ?? "").split(",").filter(Boolean);

  const open = () => dialog.current?.showModal();
  const close = () => dialog.current?.close();

  // Klik na pozadí (mimo obsah okna) okno zavře.
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    const onClick = (e: MouseEvent) => {
      if (e.target === d) d.close();
    };
    d.addEventListener("click", onClick);
    return () => d.removeEventListener("click", onClick);
  }, []);

  const removeFrom = (key: string, value: string) => toggle(key, value);
  const chips: { key: string; label: string; remove: () => void }[] = [];
  if (filters.city && cities.length) chips.push({ key: "mesto", label: filters.city, remove: () => setValue("mesto", "") });
  for (const d of filters.dispositions) chips.push({ key: `d-${d}`, label: d, remove: () => removeFrom("dispozice", d) });
  if (filters.priceMin || filters.priceMax)
    chips.push({ key: "cena", label: range(filters.priceMin, filters.priceMax, "Kč"), remove: () => push((p) => (p.delete("cena_od"), p.delete("cena_do"))) });
  if (filters.areaMin || filters.areaMax)
    chips.push({ key: "plocha", label: range(filters.areaMin, filters.areaMax, "m²"), remove: () => push((p) => (p.delete("plocha_od"), p.delete("plocha_do"))) });
  for (const f of filters.features) chips.push({ key: `f-${f}`, label: FEATURES[f as FeatureKey].label, remove: () => removeFrom("prislusenstvi", f) });
  for (const c of filters.conditions) chips.push({ key: `s-${c}`, label: conditionLabel[c as keyof typeof conditionLabel], remove: () => removeFrom("stav", c) });
  for (const c of filters.constructions)
    chips.push({ key: `k-${c}`, label: constructionLabel[c as keyof typeof constructionLabel], remove: () => removeFrom("konstrukce", c) });
  for (const c of filters.ownerships) chips.push({ key: `v-${c}`, label: ownershipLabel[c as keyof typeof ownershipLabel], remove: () => removeFrom("vlastnictvi", c) });
  for (const c of filters.energy) chips.push({ key: `e-${c}`, label: `Třída ${c}`, remove: () => removeFrom("energie", c) });
  if (filters.furnished)
    chips.push({ key: "vyb", label: furnishedLabel[filters.furnished as keyof typeof furnishedLabel], remove: () => setValue("vybaveni", "") });
  if (filters.pets) chips.push({ key: "zv", label: "Zvířata povolena", remove: () => setValue("zvirata", "") });

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={open}
          aria-haspopup="dialog"
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-ink bg-ink px-4 py-2 text-sm font-semibold text-surface transition-colors hover:bg-primary hover:border-primary"
        >
          <FilterIcon />
          Filtry
          {count ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-surface px-1 text-xs font-bold text-ink">{count}</span> : null}
        </button>
        {chips.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={c.remove}
            aria-label={`Odebrat filtr ${c.label}`}
            className="group inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-primary/25 bg-primary/8 py-1.5 pr-2 pl-3 text-sm text-primary transition-colors hover:border-primary"
          >
            {c.label}
            <span aria-hidden="true" className="grid h-4 w-4 place-items-center rounded-full bg-primary/15 text-[10px] leading-none group-hover:bg-primary group-hover:text-on-primary">
              ✕
            </span>
          </button>
        ))}
        {chips.length > 1 ? (
          <button type="button" onClick={clear} className="cursor-pointer px-2 text-sm font-semibold text-muted underline-offset-4 hover:text-ink hover:underline">
            Zrušit vše
          </button>
        ) : null}
      </div>

      <dialog
        ref={dialog}
        aria-labelledby="filtry-nadpis"
        className="rk-dialog m-0 mt-auto max-h-[92dvh] w-full max-w-none rounded-t-card bg-surface p-0 text-ink shadow-card-hover sm:m-auto sm:max-h-[88dvh] sm:w-[min(44rem,calc(100%-2rem))] sm:rounded-card"
      >
        <div className="flex max-h-[inherit] flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-7">
            <h2 id="filtry-nadpis" className="text-2xl">
              Filtry
            </h2>
            <button type="button" onClick={close} aria-label="Zavřít filtry" className="grid h-10 w-10 cursor-pointer place-items-center rounded-full hover:bg-surface-muted">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          <div className={`flex-1 space-y-7 overflow-y-auto px-5 py-6 transition-opacity sm:px-7 ${pending ? "opacity-70" : ""}`}>
            <div className="grid gap-6 sm:grid-cols-2">
              {cities.length ? (
                <Group title="Lokalita">
                  <select value={params.get("mesto") ?? ""} onChange={(e) => setValue("mesto", e.target.value)} className="rk-input">
                    <option value="">Kdekoli</option>
                    {cities.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Group>
              ) : null}
              <Group title="Vybavení">
                <select value={params.get("vybaveni") ?? ""} onChange={(e) => setValue("vybaveni", e.target.value)} className="rk-input">
                  <option value="">Nerozhoduje</option>
                  {FURNISHED.map((f) => (
                    <option key={f} value={f}>
                      {furnishedLabel[f]}
                    </option>
                  ))}
                </select>
              </Group>
            </div>
            {showDispositions ? (
              <Group title="Dispozice">
                <Chips options={DISPOSITIONS.map((d) => ({ value: d, label: d }))} selected={selected("dispozice")} onToggle={(v) => toggle("dispozice", v)} />
              </Group>
            ) : null}
            <div className="grid gap-6 sm:grid-cols-2">
              <Group title="Cena">
                <Range from="cena_od" to="cena_do" params={params} onCommit={setValue} unit="Kč" />
              </Group>
              <Group title="Užitná plocha">
                <Range from="plocha_od" to="plocha_do" params={params} onCommit={setValue} unit="m²" />
              </Group>
            </div>
            <Group title="Příslušenství">
              <Chips
                options={Object.entries(FEATURES).map(([value, f]) => ({ value, label: f.label }))}
                selected={selected("prislusenstvi")}
                onToggle={(v) => toggle("prislusenstvi", v)}
              />
            </Group>
            <Group title="Stav objektu">
              <Chips options={CONDITIONS.map((c) => ({ value: c, label: conditionLabel[c] }))} selected={selected("stav")} onToggle={(v) => toggle("stav", v)} />
            </Group>
            <div className="grid gap-6 sm:grid-cols-2">
              <Group title="Konstrukce">
                <Chips options={CONSTRUCTIONS.map((c) => ({ value: c, label: constructionLabel[c] }))} selected={selected("konstrukce")} onToggle={(v) => toggle("konstrukce", v)} />
              </Group>
              <Group title="Vlastnictví">
                <Chips options={OWNERSHIPS.map((c) => ({ value: c, label: ownershipLabel[c] }))} selected={selected("vlastnictvi")} onToggle={(v) => toggle("vlastnictvi", v)} />
              </Group>
            </div>
            <Group title="Energetická třída">
              <Chips options={ENERGY.map((c) => ({ value: c, label: c }))} selected={selected("energie")} onToggle={(v) => toggle("energie", v)} />
            </Group>
            {showPets ? (
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-line px-4 py-3 text-sm font-medium">
                Zvířata povolena
                <input
                  type="checkbox"
                  role="switch"
                  checked={params.get("zvirata") === "ano"}
                  onChange={(e) => setValue("zvirata", e.target.checked ? "ano" : "")}
                  className="rk-switch"
                />
              </label>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-line bg-surface px-5 py-4 sm:px-7">
            <button
              type="button"
              onClick={clear}
              disabled={!count}
              className="cursor-pointer rounded-full px-3 py-2 text-sm font-semibold underline-offset-4 hover:underline disabled:cursor-default disabled:text-muted disabled:no-underline"
            >
              Vymazat filtry
            </button>
            <button
              type="button"
              onClick={close}
              aria-live="polite"
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
            >
              {pending ? "Počítám…" : `Zobrazit ${resultCount} ${plural(resultCount, "nabídku", "nabídky", "nabídek")}`}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}

function FilterIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M4 6h16M7 12h10M10 18h4" strokeLinecap="round" />
    </svg>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2.5 text-sm font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

function Chips({ options, selected, onToggle }: { options: { value: string; label: string }[]; selected: string[]; onToggle: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = selected.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(o.value)}
            className={`cursor-pointer rounded-xl border px-3.5 py-2 text-sm transition-colors ${on ? "border-primary bg-primary-soft font-semibold text-primary" : "border-line bg-surface hover:border-ink/40"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function Range({
  from,
  to,
  params,
  onCommit,
  unit,
}: {
  from: string;
  to: string;
  params: URLSearchParams | ReturnType<typeof useSearchParams>;
  onCommit: (key: string, value: string) => void;
  unit: string;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <NumberInput name={from} value={params.get(from) ?? ""} onCommit={onCommit} label="od" unit={unit} />
      <NumberInput name={to} value={params.get(to) ?? ""} onCommit={onCommit} label="do" unit={unit} />
    </div>
  );
}

/** Číslo se potvrdí po chvilce psaní, Enterem nebo opuštěním pole. */
function NumberInput({ name, value, onCommit, label, unit }: { name: string; value: string; onCommit: (k: string, v: string) => void; label: string; unit: string }) {
  const pretty = (v: string) => (v ? Number(v).toLocaleString("cs-CZ") : "");
  const [text, setText] = useState(pretty(value));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    // Hodnota v URL se změnila zvenku (např. „Vymazat filtry“): převezmi ji.
    setPrev(value);
    setText(pretty(value));
  }
  const commit = (v: string) => {
    if (timer.current) clearTimeout(timer.current);
    const digits = v.replace(/\D/g, "");
    if (digits !== value) onCommit(name, digits);
  };
  return (
    <label className="relative block text-sm">
      <span className="sr-only">
        {label} ({unit})
      </span>
      <input
        inputMode="numeric"
        placeholder={label}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (timer.current) clearTimeout(timer.current);
          const v = e.target.value;
          timer.current = setTimeout(() => commit(v), 700);
        }}
        onBlur={(e) => {
          commit(e.target.value);
          setText(pretty(e.target.value.replace(/\D/g, "")));
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit(e.currentTarget.value);
          }
        }}
        className="rk-input pr-10"
      />
      <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted">
        {unit}
      </span>
    </label>
  );
}
