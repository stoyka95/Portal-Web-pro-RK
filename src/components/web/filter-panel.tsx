"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";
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
} from "@/lib/filters";
import { conditionLabel, constructionLabel, furnishedLabel, ownershipLabel } from "@/lib/labels";

type Props = { cities: string[]; showDispositions: boolean; showPets: boolean; resultCount: number };

/** Filtry výpisu. Každá změna se hned propíše do URL, server přepočítá výsledky. */
export function FilterPanel({ cities, showDispositions, showPets, resultCount }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const filters = parseFilters(new URLSearchParams(params.toString()));
  const count = activeFilterCount(filters);

  const push = (mutate: (p: URLSearchParams) => void) => {
    const next = new URLSearchParams(params.toString());
    mutate(next);
    next.delete("strana");
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };
  const setValue = (key: string, value: string) => push((p) => (value ? p.set(key, value) : p.delete(key)));
  const toggle = (key: string, value: string) =>
    push((p) => {
      const current = (p.get(key) ?? "").split(",").filter(Boolean);
      const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
      if (next.length) p.set(key, next.join(","));
      else p.delete(key);
    });
  const selected = (key: string) => (params.get(key) ?? "").split(",").filter(Boolean);
  const clear = () =>
    push((p) => {
      for (const key of [...p.keys()]) if (!["razeni", "zobrazeni"].includes(key)) p.delete(key);
    });

  const body = (
    <div className="space-y-6">
      {cities.length ? (
      <Group title="Město">
        <select value={params.get("mesto") ?? ""} onChange={(e) => setValue("mesto", e.target.value)} className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm">
          <option value="">Kdekoli</option>
          {cities.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Group>
      ) : null}
      {showDispositions ? (
        <Group title="Dispozice">
          <Chips options={DISPOSITIONS.map((d) => ({ value: d, label: d }))} selected={selected("dispozice")} onToggle={(v) => toggle("dispozice", v)} />
        </Group>
      ) : null}
      <Group title="Cena (Kč)">
        <Range from="cena_od" to="cena_do" params={params} onCommit={setValue} placeholderFrom="od" placeholderTo="do" />
      </Group>
      <Group title="Užitná plocha (m²)">
        <Range from="plocha_od" to="plocha_do" params={params} onCommit={setValue} placeholderFrom="od" placeholderTo="do" />
      </Group>
      <Group title="Příslušenství">
        <Chips
          options={Object.entries(FEATURES).map(([value, f]) => ({ value, label: f.label }))}
          selected={selected("prislusenstvi")}
          onToggle={(v) => toggle("prislusenstvi", v)}
        />
      </Group>
      <Group title="Stav">
        <Chips options={CONDITIONS.map((c) => ({ value: c, label: conditionLabel[c] }))} selected={selected("stav")} onToggle={(v) => toggle("stav", v)} />
      </Group>
      <Group title="Konstrukce">
        <Chips options={CONSTRUCTIONS.map((c) => ({ value: c, label: constructionLabel[c] }))} selected={selected("konstrukce")} onToggle={(v) => toggle("konstrukce", v)} />
      </Group>
      <Group title="Vlastnictví">
        <Chips options={OWNERSHIPS.map((c) => ({ value: c, label: ownershipLabel[c] }))} selected={selected("vlastnictvi")} onToggle={(v) => toggle("vlastnictvi", v)} />
      </Group>
      <Group title="Energetická třída">
        <Chips options={ENERGY.map((c) => ({ value: c, label: c }))} selected={selected("energie")} onToggle={(v) => toggle("energie", v)} />
      </Group>
      <Group title="Vybavení">
        <select value={params.get("vybaveni") ?? ""} onChange={(e) => setValue("vybaveni", e.target.value)} className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm">
          <option value="">Nerozhoduje</option>
          {FURNISHED.map((f) => (
            <option key={f} value={f}>
              {furnishedLabel[f]}
            </option>
          ))}
        </select>
      </Group>
      {showPets ? (
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={params.get("zvirata") === "ano"} onChange={(e) => setValue("zvirata", e.target.checked ? "ano" : "")} className="h-4 w-4 accent-primary" />
          Zvířata povolena
        </label>
      ) : null}
      {count ? (
        <button type="button" onClick={clear} className="cursor-pointer text-sm font-semibold text-primary underline-offset-4 hover:underline">
          Zrušit všechny filtry
        </button>
      ) : null}
    </div>
  );

  return (
    <>
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="filtry-mobil"
          className="w-full cursor-pointer rounded-full border border-line bg-surface px-4 py-3 text-sm font-semibold"
        >
          Filtry{count ? ` (${count})` : ""}
        </button>
        <div
          id="filtry-mobil"
          className={`fixed inset-0 z-40 transition-opacity ${open ? "visible opacity-100" : "invisible opacity-0"}`}
          aria-hidden={!open}
        >
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filtry"
            className={`absolute inset-y-2 left-2 flex w-[88%] max-w-sm flex-col overflow-hidden rounded-card bg-surface shadow-card-hover transition-transform ${open ? "translate-x-0" : "-translate-x-full"}`}
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <p className="font-serif text-xl">Filtry</p>
              <button type="button" onClick={() => setOpen(false)} className="cursor-pointer rounded-full px-3 py-1 hover:bg-sand">
                Zavřít
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-5">{body}</div>
            <div className="border-t border-line p-4">
              <button type="button" onClick={() => setOpen(false)} className="w-full cursor-pointer rounded-full bg-primary px-4 py-3 text-sm font-semibold text-on-primary">
                {pending ? "Počítám…" : `Zobrazit ${resultCount} výsledků`}
              </button>
            </div>
          </div>
        </div>
      </div>
      <aside aria-label="Filtry" className="card hidden self-start p-6 lg:sticky lg:top-24 lg:block">
        <p className="mb-5 font-serif text-xl">Filtry</p>
        <div className={`transition-opacity ${pending ? "opacity-60" : ""}`}>{body}</div>
      </aside>
    </>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

function Chips({ options, selected, onToggle }: { options: { value: string; label: string }[]; selected: string[]; onToggle: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = selected.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(o.value)}
            className={`cursor-pointer rounded-full border px-3 py-1 text-sm transition-colors ${on ? "border-primary bg-primary text-on-primary" : "border-line bg-surface hover:border-primary"}`}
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
  placeholderFrom,
  placeholderTo,
}: {
  from: string;
  to: string;
  params: URLSearchParams | ReturnType<typeof useSearchParams>;
  onCommit: (key: string, value: string) => void;
  placeholderFrom: string;
  placeholderTo: string;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <NumberInput name={from} value={params.get(from) ?? ""} onCommit={onCommit} label={placeholderFrom} />
      <NumberInput name={to} value={params.get(to) ?? ""} onCommit={onCommit} label={placeholderTo} />
    </div>
  );
}

/** Číslo se potvrdí po chvilce psaní, Enterem nebo opuštěním pole. */
function NumberInput({ name, value, onCommit, label }: { name: string; value: string; onCommit: (k: string, v: string) => void; label: string }) {
  const [text, setText] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    // Hodnota v URL se změnila zvenku (např. „Zrušit filtry“): převezmi ji.
    setPrev(value);
    setText(value);
  }
  const commit = (v: string) => {
    if (timer.current) clearTimeout(timer.current);
    const digits = v.replace(/\D/g, "");
    if (digits !== value) onCommit(name, digits);
  };
  return (
    <label className="text-sm">
      <span className="sr-only">{label}</span>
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
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && commit(e.currentTarget.value)}
        className="w-full rounded-xl border border-line bg-surface-muted px-3 py-2"
      />
    </label>
  );
}
