"use client";

import { useState } from "react";

export function ShareActions({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };
  const btn = "cursor-pointer rounded-full border border-line bg-surface px-3 py-2 text-sm hover:border-primary";
  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <button type="button" onClick={share} className={btn}>
        {copied ? "Odkaz zkopírován" : "Sdílet"}
      </button>
      <button type="button" onClick={() => window.print()} className={btn}>
        Tisk / PDF
      </button>
    </div>
  );
}
