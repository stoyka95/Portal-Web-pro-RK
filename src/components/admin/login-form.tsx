"use client";

import { useActionState } from "react";
import { loginAction, type LoginState } from "@/app/admin/prihlaseni/actions";
import type { LoginOption } from "@/server/auth/provider";
import { roleLabel } from "@/server/auth/types";
import { btn, inputClass } from "./ui";

export function LoginForm({ options, next }: { options: LoginOption[]; next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink">Ukázkový uživatel</legend>
        <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
          {options.map((o, i) => (
            <label key={o.id} className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line px-3 py-2 text-sm has-[:checked]:border-primary has-[:checked]:bg-sage/50">
              <input type="radio" name="userId" value={o.id} defaultChecked={state.userId ? state.userId === o.id : i === 0} className="accent-[var(--rk-primary)]" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink">{o.name}</span>
                <span className="block text-xs text-muted">{roleLabel[o.role]}{o.position ? ` · ${o.position}` : ""}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-ink">Heslo pro ukázku</span>
        <input type="password" name="password" required autoComplete="current-password" className={inputClass} />
      </label>
      {state.message ? <p role="alert" className="text-sm font-medium text-danger">{state.message}</p> : null}
      <button type="submit" disabled={pending} className={btn("primary", "w-full py-2.5")}>
        {pending ? "Přihlašuji…" : "Přihlásit se"}
      </button>
    </form>
  );
}
