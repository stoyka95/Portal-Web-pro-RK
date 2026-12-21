import { ActionForm } from "./action-form";
import { btn, inputClass } from "./ui";
import { statusLabel, type PropertyStatus, type PublishCheck } from "@/server/admin/properties";
import type { ActionResult } from "@/server/admin/form-data";

type Props = {
  action: (prev: ActionResult | null, fd: FormData) => Promise<ActionResult>;
  status: PropertyStatus;
  transitions: PropertyStatus[];
  checks: PublishCheck[] | null;
};

/** Přechody stavu nabídky; u zveřejnění kontrolní seznam a možnost ručního potvrzení smlouvy. */
export function StatusControl({ action, status, transitions, checks }: Props) {
  const publishing = transitions.includes("published") && status === "preparing";
  const needsReason = Boolean(checks?.some((c) => c.overridable && !c.ok));
  const blocking = checks?.filter((c) => !c.ok && !c.overridable) ?? [];
  return (
    <div className="space-y-3">
      {publishing && checks ? (
        <ul className="space-y-1.5 text-sm">
          {checks.map((c) => (
            <li key={c.key} className="flex items-start gap-2">
              <span aria-hidden className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-xs font-bold ${c.ok ? "bg-sage text-primary-deep" : c.overridable ? "bg-[#f6e7c8] text-[#7a4b06]" : "bg-[#f8dcd3] text-[#8a2c0d]"}`}>
                {c.ok ? "✓" : "!"}
              </span>
              <span>
                <span className={c.ok ? "text-ink" : "font-medium text-ink"}>{c.label}</span>
                <span className="sr-only">{c.ok ? " – splněno" : " – chybí"}</span>
                {c.detail ? <span className="block text-xs text-muted">{c.detail}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {transitions.length === 0 ? (
        <p className="text-sm text-muted">Stav může měnit jen makléř nabídky nebo administrátor.</p>
      ) : (
        <ActionForm action={action}>
          {publishing && needsReason ? (
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Důvod zveřejnění bez nahrané smlouvy</span>
              <input name="reason" placeholder="např. smlouva podepsána v kanceláři 20. 12." className={inputClass} />
              <span className="mt-1 block text-xs text-muted">Aspoň 10 znaků. Uloží se do auditu.</span>
            </label>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {transitions.map((t) => (
              <button key={t} type="submit" name="to" value={t}
                disabled={t === "published" && publishing && blocking.length > 0}
                className={btn(t === "published" ? "primary" : t === "archived" ? "danger" : "secondary", "px-3 py-1.5")}>
                {t === "published" && status === "reserved" ? "Zrušit rezervaci" : `→ ${statusLabel[t]}`}
              </button>
            ))}
          </div>
          {publishing && blocking.length ? <p className="text-xs text-muted">Zveřejnit půjde po splnění červených bodů.</p> : null}
        </ActionForm>
      )}
    </div>
  );
}
