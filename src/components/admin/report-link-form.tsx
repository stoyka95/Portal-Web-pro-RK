"use client";

import { useState } from "react";
import type { ActionResult } from "@/server/admin/form-data";
import { ActionForm } from "./action-form";
import { Field, btn, inputClass } from "./ui";

type Result = { url: string; expires: string };

/** Formulář pro tajný odkaz na report majiteli; po vytvoření ukáže odkaz ke zkopírování. */
export function ReportLinkForm({ action, defaultFrom, defaultTo }: {
  action: (prev: ActionResult<Result> | null, fd: FormData) => Promise<ActionResult<Result>>;
  defaultFrom: string;
  defaultTo: string;
}) {
  const [link, setLink] = useState<Result | null>(null);
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-3">
      <ActionForm action={action} submitLabel="Vytvořit odkaz" pendingLabel="Připravuji…" labels={{ from: "Od", to: "Do", validDays: "Platnost", recommendation: "Doporučení" }}
        onSuccess={(r) => { setLink(r.ok ? r.data ?? null : null); setCopied(false); }}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Od"><input type="date" name="from" defaultValue={defaultFrom} required className={inputClass} /></Field>
          <Field label="Do"><input type="date" name="to" defaultValue={defaultTo} required className={inputClass} /></Field>
        </div>
        <Field label="Platnost odkazu">
          <select name="validDays" defaultValue="14" className={inputClass}>
            <option value="3">3 dny</option>
            <option value="7">7 dní</option>
            <option value="14">14 dní</option>
            <option value="30">30 dní</option>
          </select>
        </Field>
        <Field label="Doporučení makléře" hint="Uvidí ho majitel v reportu. Nejvýše 1 500 znaků.">
          <textarea name="recommendation" rows={4} maxLength={1500} className={inputClass} placeholder="Např. zájem je stabilní, navrhuji ponechat cenu do konce měsíce." />
        </Field>
      </ActionForm>
      {link ? (
        <div className="rounded-xl border border-line bg-surface-muted p-3 text-sm">
          <p className="mb-2 font-medium">Odkaz platí do {new Date(link.expires).toLocaleDateString("cs-CZ")}.</p>
          <input readOnly value={link.url} aria-label="Odkaz na report" className={`${inputClass} font-mono text-xs`} onFocus={(e) => e.currentTarget.select()} />
          <div className="mt-2 flex gap-2">
            <button type="button" className={btn("secondary")} onClick={() => { void navigator.clipboard.writeText(link.url).then(() => setCopied(true)); }}>
              {copied ? "Zkopírováno" : "Kopírovat"}
            </button>
            <a href={link.url} target="_blank" rel="noreferrer" className={btn("ghost")}>Otevřít ↗</a>
          </div>
        </div>
      ) : null}
    </div>
  );
}
