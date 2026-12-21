"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/server/admin/form-data";
import { btn } from "./ui";

type Candidate = { contactId: string; name: string };

/** Hromadné oslovení ve dvou krocích: výběr → potvrzení s přehledem příjemců. */
export function OutreachForm({ candidates, action }: {
  candidates: Candidate[];
  action: (contactIds: string[]) => Promise<ActionResult<{ queued: number; skipped: number }>>;
}) {
  const [picked, setPicked] = useState<Set<string>>(() => new Set(candidates.map((c) => c.contactId)));
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  if (!candidates.length) return <p className="text-sm text-muted">Nikoho dalšího nelze oslovit – chybí souhlas s marketingem, e-mail, nebo už e-mail dostali.</p>;
  const chosen = candidates.filter((c) => picked.has(c.contactId));

  if (confirming) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-ink">Odešle se e-mail s odkazem na nabídku těmto <strong>{chosen.length}</strong> lidem (v demu jen do fronty, nic neodchází):</p>
        <ul className="max-h-48 overflow-auto rounded-xl bg-surface-muted p-3 text-sm">{chosen.map((c) => <li key={c.contactId}>{c.name}</li>)}</ul>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={pending || !chosen.length} className={btn("primary")} onClick={() => start(async () => {
            const r = await action(chosen.map((c) => c.contactId));
            setMsg(r.ok && r.data ? { ok: true, text: `Ve frontě ${r.data.queued} e-mailů${r.data.skipped ? `, ${r.data.skipped} přeskočeno` : ""}.` } : { ok: false, text: r.message ?? "Nepovedlo se." });
            setConfirming(false);
            router.refresh();
          })}>{pending ? "Odesílám…" : `Potvrdit a oslovit ${chosen.length}`}</button>
          <button type="button" className={btn("secondary")} onClick={() => setConfirming(false)}>Zpět</button>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <ul className="max-h-64 space-y-1 overflow-auto text-sm">
        {candidates.map((c) => (
          <li key={c.contactId}>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={picked.has(c.contactId)} onChange={(e) => {
                const next = new Set(picked);
                if (e.target.checked) next.add(c.contactId); else next.delete(c.contactId);
                setPicked(next);
              }} />
              {c.name}
            </label>
          </li>
        ))}
      </ul>
      <button type="button" disabled={!chosen.length} className={btn("primary")} onClick={() => setConfirming(true)}>Pokračovat ({chosen.length})</button>
      {msg ? <p role="status" className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p> : null}
    </div>
  );
}
