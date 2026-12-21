"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/server/admin/form-data";
import { Field, btn, inputClass, type BtnVariant } from "./ui";

function Status({ msg }: { msg: { ok: boolean; text?: string } | null }) {
  return msg?.text ? <p role="status" className={`mt-1 text-xs ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p> : null;
}

/** Výběr, který se uloží hned po změně (např. fáze obchodu). */
export function QuickSelect({ label, value: initial, options, action, hideLabel = false }: {
  label: string;
  value: string;
  options: [string, string][];
  action: (value: string) => Promise<ActionResult>;
  /** V tabulce stačí popisek pro čtečky; sloupec má záhlaví. */
  hideLabel?: boolean;
}) {
  const [value, setValue] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text?: string } | null>(null);
  const [pending, start] = useTransition();
  const select = (
        <select
          value={value}
          disabled={pending}
          className={inputClass}
          onChange={(e) => {
            const next = e.target.value;
            const prev = value;
            setValue(next);
            start(async () => {
              const r = await action(next);
              if (!r.ok) setValue(prev);
              setMsg({ ok: r.ok, text: r.message });
            });
          }}
        >
          {options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
  );
  return (
    <div>
      {hideLabel ? <label className="block"><span className="sr-only">{label}</span>{select}</label> : <Field label={label}>{select}</Field>}
      <Status msg={msg} />
    </div>
  );
}

/** Zaškrtávátko s okamžitým uložením (kontrolní seznam, hotové úkoly). */
export function QuickCheck({ checked: initial, label, action, children, strike = true }: {
  checked: boolean;
  label: string;
  action: (checked: boolean) => Promise<ActionResult>;
  children?: ReactNode;
  /** Přeškrtnout hotovou položku (úkoly, kontrolní seznam); u přepínačů vypnout. */
  strike?: boolean;
}) {
  const [checked, setChecked] = useState(initial);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <label className={`flex cursor-pointer items-start gap-3 ${pending ? "opacity-60" : ""}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={pending}
        className="mt-0.5 size-4 accent-[var(--color-primary)]"
        onChange={(e) => {
          const next = e.target.checked;
          setChecked(next);
          start(async () => {
            const r = await action(next);
            if (!r.ok) {
              setChecked(!next);
              setErr(r.message ?? "Nepovedlo se uložit.");
            } else {
              setErr(null);
              router.refresh();
            }
          });
        }}
      />
      <span className="min-w-0 flex-1">
        <span className={`text-sm ${checked && strike ? "text-muted line-through" : "text-ink"}`}>{label}</span>
        {children}
        {err ? <span role="status" className="block text-xs text-danger">{err}</span> : null}
      </span>
    </label>
  );
}

/** Tlačítko nad serverovou akcí, volitelně s potvrzením. */
export function ActionButton({ action, children, variant = "secondary", confirm, className = "" }: {
  action: () => Promise<ActionResult<unknown>>;
  children: ReactNode;
  variant?: BtnVariant;
  confirm?: string;
  className?: string;
}) {
  const [msg, setMsg] = useState<{ ok: boolean; text?: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        disabled={pending}
        className={btn(variant, className)}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          start(async () => {
            const r = await action();
            setMsg({ ok: r.ok, text: r.message });
          });
        }}
      >
        {pending ? "Pracuji…" : children}
      </button>
      <Status msg={msg} />
    </span>
  );
}
