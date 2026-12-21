"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import type { ActionResult } from "@/server/admin/form-data";

type FormAction<T> = (prev: ActionResult<T> | null, fd: FormData) => Promise<ActionResult<T>>;

/**
 * Formulář nad serverovou akcí se zprávou o výsledku. Odesílá se ručně, aby
 * při chybě validace zůstalo vyplněné vše, co uživatel napsal.
 */
export function ActionForm<T>({
  action,
  children,
  labels = {},
  submitLabel,
  pendingLabel = "Ukládám…",
  className = "space-y-3",
  resetOnSuccess = false,
  onSuccess,
}: {
  action: FormAction<T>;
  children: ReactNode;
  labels?: Record<string, string>;
  submitLabel?: string;
  pendingLabel?: string;
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: (r: ActionResult<T>) => void;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<ActionResult<T> | null>(null);
  const [pending, start] = useTransition();
  const errors = state && !state.ok ? state.errors ?? {} : {};
  return (
    <form
      ref={ref}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form, (e.nativeEvent as SubmitEvent).submitter);
        start(async () => {
          const r = await action(null, fd);
          setState(r);
          if (r.ok) {
            if (resetOnSuccess) form.reset();
            onSuccess?.(r);
          }
        });
      }}
    >
      <fieldset disabled={pending} className="contents">{children}</fieldset>
      {submitLabel ? (
        <button type="submit" disabled={pending} className="inline-flex items-center justify-center rounded-full bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50">
          {pending ? pendingLabel : submitLabel}
        </button>
      ) : null}
      {Object.keys(errors).length ? (
        <ul className="space-y-0.5 rounded-xl bg-[#fbeee9] px-3 py-2 text-xs text-[#8a2c0d]">
          {Object.entries(errors).map(([k, v]) => <li key={k}><strong>{labels[k] ?? k}:</strong> {v}</li>)}
        </ul>
      ) : null}
      {state?.message ? (
        <p role={state.ok ? "status" : "alert"} className={`text-sm font-medium ${state.ok ? "text-success" : "text-danger"}`}>{state.message}</p>
      ) : null}
    </form>
  );
}
