"use client";

import { useState, type ReactNode } from "react";

/** Přepínač „Dotaz / Prohlídka“ v kartě makléře. */
export function InterestTabs({ question, viewing }: { question: ReactNode; viewing: ReactNode }) {
  const [tab, setTab] = useState<"q" | "v">("v");
  const btn = (t: "q" | "v", label: string) => (
    <button
      type="button"
      role="tab"
      id={`tab-${t}`}
      aria-selected={tab === t}
      aria-controls={`panel-${t}`}
      onClick={() => setTab(t)}
      className={`flex-1 cursor-pointer rounded-full px-4 py-2 text-sm font-semibold transition-colors ${tab === t ? "bg-primary text-on-primary" : "text-muted hover:text-ink"}`}
    >
      {label}
    </button>
  );
  return (
    <div>
      <div role="tablist" aria-label="Způsob kontaktu" className="flex gap-1 rounded-full bg-surface-muted p-1 ring-1 ring-line">
        {btn("v", "Prohlídka")}
        {btn("q", "Dotaz")}
      </div>
      <div id="panel-v" role="tabpanel" aria-labelledby="tab-v" hidden={tab !== "v"} className="mt-5">
        {viewing}
      </div>
      <div id="panel-q" role="tabpanel" aria-labelledby="tab-q" hidden={tab !== "q"} className="mt-5">
        {question}
      </div>
    </div>
  );
}
