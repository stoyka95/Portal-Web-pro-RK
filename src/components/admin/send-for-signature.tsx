"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/server/admin/form-data";
import { btn } from "./ui";

/** Odeslání k podpisu s potvrzovací obrazovkou: příjemci, pořadí a dokument. */
export function SendForSignature({ signers, documentLabel, pdfHref, providers, action, warning }: {
  signers: { name: string; email: string | null; role: string; order: number }[];
  documentLabel: string;
  pdfHref: string;
  providers: { code: string; label: string }[];
  action: (provider: string) => Promise<ActionResult>;
  warning?: string;
}) {
  const [step, setStep] = useState<"idle" | "confirm">("idle");
  const [provider, setProvider] = useState(providers[0]?.code ?? "mock");
  const [msg, setMsg] = useState<{ ok: boolean; text?: string } | null>(null);
  const [pending, start] = useTransition();
  if (step === "idle") {
    return (
      <div className="space-y-2">
        <button type="button" className={btn("primary")} onClick={() => setStep("confirm")}>Odeslat k podpisu…</button>
        {msg?.text ? <p role="status" className={`text-xs ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p> : null}
      </div>
    );
  }
  return (
    <div className="space-y-3 rounded-2xl border border-primary/40 bg-sage/40 p-3 text-sm">
      <p className="font-semibold text-ink">Zkontrolujte před odesláním</p>
      {warning ? <p className="rounded-xl bg-[#f8dcd3] px-3 py-2 text-xs text-[#8a2c0d]">{warning}</p> : null}
      <p>Dokument: <a href={pdfHref} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">{documentLabel} (PDF) ↗</a></p>
      <ol className="list-decimal space-y-0.5 pl-5">
        {signers.map((s) => <li key={`${s.order}-${s.name}`}>{s.name} <span className="text-muted">· {s.role}{s.email ? ` · ${s.email}` : " · bez e-mailu"}</span></li>)}
      </ol>
      <label className="block">
        <span className="mb-1 block text-xs text-muted">Poskytovatel podpisu</span>
        <select value={provider} onChange={(e) => setProvider(e.target.value)} className="w-full rounded-xl border border-line bg-surface px-3 py-2">
          {providers.map((p) => <option key={p.code} value={p.code}>{p.label}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} className={btn("primary")} onClick={() => start(async () => {
          const r = await action(provider);
          setMsg({ ok: r.ok, text: r.message });
          setStep("idle");
        })}>{pending ? "Odesílám…" : "Potvrdit odeslání"}</button>
        <button type="button" className={btn("secondary")} onClick={() => setStep("idle")}>Zpět</button>
      </div>
    </div>
  );
}
