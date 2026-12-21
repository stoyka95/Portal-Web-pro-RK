import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/** Základní stavební prvky administrace: hutnější varianta webových karet. */

export function PageHeader({ title, eyebrow, actions, children }: { title: string; eyebrow?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {eyebrow ? <div className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-muted">{eyebrow}</div> : null}
        <h1 className="font-serif text-2xl text-ink sm:text-3xl">{title}</h1>
        {children ? <div className="mt-1 text-sm text-muted">{children}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

export function Panel({ title, actions, children, className = "", id }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`rounded-[22px] border border-line bg-surface p-4 shadow-[0_1px_0_rgba(19,38,29,0.04)] sm:p-5 ${className}`}>
      {title || actions ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title ? <h2 className="text-base font-semibold text-ink">{title}</h2> : <span />}
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

const btnBase = "inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const btnVariants = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  secondary: "border border-line bg-surface text-ink hover:border-primary hover:text-primary",
  danger: "border border-[#e5c4bb] bg-surface text-[#9a3412] hover:bg-[#fbeee9]",
  ghost: "text-primary hover:bg-sage/60",
} as const;
export type BtnVariant = keyof typeof btnVariants;
export const btn = (v: BtnVariant = "primary", extra = "") => `${btnBase} ${btnVariants[v]} ${extra}`;

export function LinkButton({ variant = "primary", className = "", ...props }: ComponentProps<typeof Link> & { variant?: BtnVariant }) {
  return <Link {...props} className={btn(variant, className)} />;
}

const tones = {
  neutral: "bg-surface-muted text-ink border-line",
  green: "bg-sage text-primary-deep border-transparent",
  amber: "bg-[#f6e7c8] text-[#7a4b06] border-transparent",
  red: "bg-[#f8dcd3] text-[#8a2c0d] border-transparent",
  blue: "bg-[#dde7f2] text-[#1e3a5f] border-transparent",
  dark: "bg-primary-deep text-white border-transparent",
} as const;
export type Tone = keyof typeof tones;

export function Pill({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-line bg-surface-muted px-4 py-8 text-center text-sm text-muted">{children}</p>;
}

/** Tabulka: na mobilu se vodorovně posouvá, záhlaví zůstává čitelné. */
export function Table({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="-mx-4 overflow-x-auto sm:mx-0">
      <table className="w-full min-w-[640px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i} scope="col" className="border-b border-line px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted first:pl-4 sm:first:pl-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:border-b [&_td]:border-line/70 [&_td]:px-3 [&_td]:py-2.5 [&_td:first-child]:pl-4 sm:[&_td:first-child]:pl-3 [&_tr:hover_td]:bg-surface-muted">
          {children}
        </tbody>
      </table>
    </div>
  );
}

export const inputBase =
  "rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 aria-[invalid=true]:border-[#b4532a]";
export const inputClass = `${inputBase} w-full`;

export function Field({ label, hint, error, children, className = "" }: { label: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block text-sm ${className}`}>
      <span className="mb-1 block font-medium text-ink">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-xs font-medium text-[#9a3412]">{error}</span> : hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

export function Tabs({ items, current }: { items: { key: string; label: string; href: string; count?: number }[]; current: string }) {
  return (
    <nav aria-label="Záložky" className="-mx-4 mb-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-1 rounded-full border border-line bg-surface p-1">
        {items.map((t) => (
          <li key={t.key}>
            <Link
              href={t.href}
              aria-current={t.key === current ? "page" : undefined}
              className={`block whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${t.key === current ? "bg-primary text-on-primary" : "text-ink hover:bg-sage/60"}`}
            >
              {t.label}
              {t.count ? <span className="ml-1.5 text-xs opacity-75">{t.count}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
