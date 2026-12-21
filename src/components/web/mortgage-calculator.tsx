"use client";

import { useId, useState } from "react";
import { formatCzk } from "@/lib/format";

/** Orientační hypoteční kalkulačka. Sazbu zadává návštěvník, nic se neodesílá. */
export function MortgageCalculator({ price }: { price: number }) {
  const id = useId();
  const [ownPct, setOwnPct] = useState(20);
  const [years, setYears] = useState(30);
  const [rate, setRate] = useState("");

  const principal = Math.round(price * (1 - ownPct / 100));
  const r = Number.parseFloat(rate.replace(",", "."));
  const valid = Number.isFinite(r) && r > 0 && r < 30;
  const monthly = valid ? (() => {
    const m = r / 100 / 12;
    const n = years * 12;
    return Math.round((principal * m) / (1 - (1 + m) ** -n));
  })() : null;
  const input = "w-full rounded-md border border-line bg-surface px-3 py-2";

  return (
    <div className="rounded-lg border border-line bg-surface p-5">
      <h2 className="text-xl">Hypoteční kalkulačka</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <label className="text-sm" htmlFor={`${id}-own`}>
          <span className="mb-1 block font-medium">Vlastní zdroje: {ownPct} %</span>
          <input id={`${id}-own`} type="range" min={10} max={90} step={5} value={ownPct} onChange={(e) => setOwnPct(Number(e.target.value))} className="w-full accent-primary" />
        </label>
        <label className="text-sm" htmlFor={`${id}-years`}>
          <span className="mb-1 block font-medium">Splatnost</span>
          <select id={`${id}-years`} value={years} onChange={(e) => setYears(Number(e.target.value))} className={input}>
            {[15, 20, 25, 30].map((y) => (
              <option key={y} value={y}>
                {y} let
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm" htmlFor={`${id}-rate`}>
          <span className="mb-1 block font-medium">Úroková sazba (% ročně)</span>
          <input id={`${id}-rate`} inputMode="decimal" placeholder="např. 4,9" value={rate} onChange={(e) => setRate(e.target.value)} className={input} aria-describedby={`${id}-note`} />
        </label>
      </div>
      <dl className="mt-5 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted">Výše úvěru</dt>
          <dd className="text-lg font-semibold">{formatCzk(principal)}</dd>
        </div>
        <div>
          <dt className="text-muted">Měsíční splátka</dt>
          <dd className="text-lg font-semibold" aria-live="polite">
            {monthly ? formatCzk(monthly) : "zadejte sazbu"}
          </dd>
        </div>
      </dl>
      <p id={`${id}-note`} className="mt-3 text-xs text-muted">
        Výpočet je orientační, nejde o nabídku úvěru. Skutečnou sazbu a podmínky stanoví banka.
      </p>
    </div>
  );
}
