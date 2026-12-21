"use client";

import { useState } from "react";
import { ActionForm } from "./action-form";
import { Field, inputClass } from "./ui";
import type { ActionResult } from "@/server/admin/form-data";

type Template = { key: string; label: string; body: string };

/** Odpověď zájemci: šablona předvyplní text, který jde upravit. */
export function ReplyForm({ action, templates, defaultSubject }: { action: (p: ActionResult | null, fd: FormData) => Promise<ActionResult>; templates: Template[]; defaultSubject: string }) {
  const [body, setBody] = useState(templates[0]?.body ?? "");
  return (
    <ActionForm action={action} labels={{ subject: "Předmět", body: "Zpráva" }} submitLabel="Odeslat odpověď" pendingLabel="Ukládám do fronty…">
      <Field label="Šablona">
        <select className={inputClass} onChange={(e) => setBody(templates.find((t) => t.key === e.target.value)?.body ?? "")}>
          {templates.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
        </select>
      </Field>
      <Field label="Předmět">
        <input name="subject" defaultValue={defaultSubject} className={inputClass} />
      </Field>
      <Field label="Zpráva" hint="Podpis se doplní automaticky.">
        <textarea name="body" value={body} onChange={(e) => setBody(e.target.value)} rows={8} className={inputClass} />
      </Field>
    </ActionForm>
  );
}
