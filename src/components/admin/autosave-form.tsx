"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import type { ActionResult } from "@/server/admin/form-data";
import { btn } from "./ui";

type SaveAction = (prev: ActionResult | null, fd: FormData) => Promise<ActionResult>;

/**
 * Sekce editoru s průběžným ukládáním: změna pole → po chvíli se sekce uloží.
 * Formulář se po uložení neresetuje, takže rozepsaný text nezmizí.
 */
export function AutosaveForm({ action, children, labels, disabled = false, delay = 1000 }: { action: SaveAction; children: ReactNode; labels: Record<string, string>; disabled?: boolean; delay?: number }) {
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, startTransition] = useTransition();

  const save = () => {
    if (!formRef.current || disabled) return;
    if (timer.current) clearTimeout(timer.current);
    const fd = new FormData(formRef.current);
    startTransition(async () => {
      const r = await action(null, fd);
      setResult(r);
      if (r.ok) {
        setDirty(false);
        setSavedAt(new Date().toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit" }));
      }
    });
  };

  const schedule = () => {
    if (disabled) return;
    setDirty(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, delay);
  };

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  // Neuložené změny: upozornit při odchodu ze stránky.
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const errors = result && !result.ok ? result.errors ?? {} : {};
  return (
    <form
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      onChange={schedule}
      className="space-y-4"
      data-invalid-fields={Object.keys(errors).join(" ")}
    >
      <fieldset disabled={disabled} className="contents">{children}</fieldset>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <p aria-live="polite" className="text-xs text-muted">
          {pending ? "Ukládám…" : result && !result.ok ? <span className="font-medium text-danger">{result.message}</span> : dirty ? "Neuložené změny" : savedAt ? `Uloženo v ${savedAt}` : disabled ? "Jen pro čtení" : "Změny se ukládají automaticky"}
        </p>
        {!disabled ? <button type="submit" className={btn("secondary", "px-3 py-1.5 text-xs")}>Uložit hned</button> : null}
      </div>
      {Object.keys(errors).length ? (
        <ul role="alert" className="space-y-0.5 rounded-xl bg-[#fbeee9] px-3 py-2 text-xs text-[#8a2c0d]">
          {Object.entries(errors).map(([k, v]) => <li key={k}><strong>{labels[k] ?? k}:</strong> {v}</li>)}
        </ul>
      ) : null}
    </form>
  );
}
