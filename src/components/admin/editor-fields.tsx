import type { ReactNode } from "react";
import { Field, inputClass } from "./ui";

/** Pole editoru (serverové). Hodnoty jsou výchozí, formulář ukládá AutosaveForm. */

type Base = { name: string; label: string; hint?: string; className?: string };

export function TextInput({ name, label, hint, className, value, type = "text", ...rest }: Base & { value: string | number | null | undefined; type?: string; placeholder?: string; inputMode?: "numeric" | "decimal" | "text"; required?: boolean; maxLength?: number }) {
  return (
    <Field label={label} hint={hint} className={className}>
      <input name={name} type={type} defaultValue={value ?? ""} className={inputClass} {...rest} />
    </Field>
  );
}

export function TextArea({ name, label, hint, className, value, rows = 4, maxLength }: Base & { value: string | null | undefined; rows?: number; maxLength?: number }) {
  return (
    <Field label={label} hint={hint} className={className}>
      <textarea name={name} defaultValue={value ?? ""} rows={rows} maxLength={maxLength} className={inputClass} />
    </Field>
  );
}

export function Select({ name, label, hint, className, value, options, empty = "—" }: Base & { value: string | null | undefined; options: [string, string][]; empty?: string | null }) {
  return (
    <Field label={label} hint={hint} className={className}>
      <select name={name} defaultValue={value ?? ""} className={inputClass}>
        {empty !== null ? <option value="">{empty}</option> : null}
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </Field>
  );
}

export function Check({ name, label, checked }: { name: string; label: string; checked: boolean }) {
  return (
    <label className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm has-[:checked]:border-primary has-[:checked]:bg-sage/40">
      <input type="checkbox" name={name} defaultChecked={checked} className="accent-[var(--rk-primary)]" />
      {label}
    </label>
  );
}

export function Grid({ children, cols = 2 }: { children: ReactNode; cols?: 2 | 3 | 4 }) {
  const c = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" }[cols];
  return <div className={`grid gap-3 ${c}`}>{children}</div>;
}
