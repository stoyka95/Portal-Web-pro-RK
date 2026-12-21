"use client";

import Link from "next/link";
import { useFormStatus } from "react-dom";
import { useId, type InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import type { FormState } from "@/server/forms/schemas";

export const inputClass =
  "w-full rounded-xl border border-line bg-surface-muted px-3.5 py-3 text-sm transition-colors focus:border-primary focus:bg-surface aria-[invalid=true]:border-danger";

type Base = { label: string; name: string; state: FormState; hint?: string; className?: string };

function Wrap({ label, name, state, hint, className = "", children, uid }: Base & { children: ReactNode; uid: string }) {
  const error = state.errors?.[name];
  return (
    <div className={className}>
      <label htmlFor={uid} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${uid}-err`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${uid}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const aria = (uid: string, name: string, state: FormState, hint?: string) => ({
  id: uid,
  name,
  "aria-invalid": state.errors?.[name] ? true : undefined,
  "aria-describedby": state.errors?.[name] ? `${uid}-err` : hint ? `${uid}-hint` : undefined,
  defaultValue: state.values?.[name],
});

export function TextField({ label, name, state, hint, className, ...rest }: Base & InputHTMLAttributes<HTMLInputElement>) {
  const uid = useId();
  return (
    <Wrap label={label} name={name} state={state} hint={hint} className={className} uid={uid}>
      <input className={inputClass} {...aria(uid, name, state, hint)} {...rest} />
    </Wrap>
  );
}

export function TextArea({ label, name, state, hint, className, ...rest }: Base & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const uid = useId();
  return (
    <Wrap label={label} name={name} state={state} hint={hint} className={className} uid={uid}>
      <textarea rows={4} className={inputClass} {...aria(uid, name, state, hint)} {...rest} />
    </Wrap>
  );
}

export function SelectField({
  label,
  name,
  state,
  hint,
  className,
  children,
  ...rest
}: Base & SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  const uid = useId();
  return (
    <Wrap label={label} name={name} state={state} hint={hint} className={className} uid={uid}>
      <select className={inputClass} {...aria(uid, name, state, hint)} {...rest}>
        {children}
      </select>
    </Wrap>
  );
}

/** Pole pro roboty. Lidé ho nevidí ani čtečkou; vyplněné = spam. */
export function Honeypot() {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>
        Web (nevyplňujte)
        <input type="text" name="web" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}

/** Odkaz na zásady a oddělený, nezaškrtnutý marketingový souhlas. */
export function Consents({ state, marketing = true }: { state: FormState; marketing?: boolean }) {
  return (
    <div className="space-y-3 text-sm">
      {marketing ? (
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" name="marketing" defaultChecked={state.values?.marketing === "on"} className="mt-0.5 size-4 accent-primary" />
        <span className="text-muted">Chci občas dostat e-mailem tipy a nové nabídky. Souhlas můžete kdykoli odvolat. (nepovinné)</span>
      </label>
      ) : null}
      <p className="text-xs text-muted">
        Údaje zpracujeme jen kvůli vyřízení vaší zprávy. Více v{" "}
        <Link href="/zasady-zpracovani-udaju" className="underline underline-offset-2 hover:text-primary">
          zásadách zpracování osobních údajů
        </Link>
        .
      </p>
    </div>
  );
}

export function SubmitButton({ children, className = "" }: { children: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`shimmer inline-flex items-center justify-center gap-2 rounded-full bg-primary px-7 py-3 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-wait disabled:opacity-70 ${className}`}
    >
      {pending ? "Odesílám…" : children}
    </button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (state.status === "idle" || !state.message) return <div role="status" aria-live="polite" />;
  const ok = state.status === "ok";
  return (
    <div
      role={ok ? "status" : "alert"}
      aria-live="polite"
      className={`rounded-2xl px-4 py-3 text-sm ${ok ? "bg-sage text-primary-deep" : "bg-danger/10 text-danger"}`}
    >
      <span className="font-semibold">{ok ? "Odesláno. " : "Pozor: "}</span>
      {state.message}
    </div>
  );
}

/** Po úspěchu ukáže poděkování místo formuláře. */
export function SuccessCard({ state, children }: { state: FormState; children?: ReactNode }) {
  return (
    <div role="status" aria-live="polite" className="rounded-3xl bg-sage p-6 text-center">
      <div aria-hidden="true" className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-primary text-xl text-on-primary">
        ✓
      </div>
      <p className="font-serif text-xl">Děkujeme</p>
      <p className="mt-2 text-sm">{state.message}</p>
      {children}
    </div>
  );
}
