"use client";

import { useState, useTransition } from "react";
import { moveInquiryAction } from "@/app/admin/(app)/poptavky/actions";
import { Field, inputClass } from "./ui";

export function MoveSelect({ id, status, options }: { id: string; status: string; options: [string, string][] }) {
  const [value, setValue] = useState(status);
  const [msg, setMsg] = useState<{ ok: boolean; text?: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div>
      <Field label="Stav poptávky">
        <select
          value={value}
          disabled={pending}
          className={inputClass}
          onChange={(e) => {
            const next = e.target.value;
            const prev = value;
            setValue(next);
            start(async () => {
              const r = await moveInquiryAction(id, next);
              if (!r.ok) setValue(prev);
              setMsg({ ok: r.ok, text: r.message });
            });
          }}
        >
          {options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </Field>
      {msg?.text ? <p role="status" className={`mt-1 text-xs ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p> : null}
    </div>
  );
}
