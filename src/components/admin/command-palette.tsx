"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { SearchHit } from "@/server/admin/search";
import type { NavItem } from "./nav-items";

/** Ctrl+K / ⌘K: hledání nabídek, kontaktů, obchodů a rychlá navigace. */
export function CommandPalette({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    if (q.trim().length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await fetch(`/admin/api/hledat?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        if (r.ok) {
          setHits(((await r.json()) as { hits: SearchHit[] }).hits);
          setActive(0);
        }
      } catch {
        /* přerušeno dalším psaním */
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  const nav: SearchHit[] = items
    .filter((i) => !q || i.label.toLowerCase().includes(q.toLowerCase()))
    .map((i) => ({ kind: "nabídka", label: i.label, sub: "přejít", href: i.href }));
  const results = q.trim().length >= 2 ? [...hits, ...nav] : nav;

  const go = (h: SearchHit | undefined) => {
    if (!h) return;
    setOpen(false);
    setQ("");
    setHits([]);
    router.push(h.href);
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-2 text-left text-sm text-white/70 hover:bg-white/15 hover:text-white">
        <span>Hledat…</span><kbd className="rounded bg-white/10 px-1.5 text-[11px]">Ctrl K</kbd>
      </button>
      <dialog
        ref={dialog}
        aria-label="Hledání"
        onClose={() => setOpen(false)}
        onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
        className="m-auto mt-[12vh] w-[min(640px,calc(100vw-2rem))] rounded-[22px] border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/40"
      >
        <div className="border-b border-line p-3">
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              if (e.target.value.trim().length < 2) setHits([]);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
              if (e.key === "Enter") { e.preventDefault(); go(results[active]); }
            }}
            placeholder="Kód DK-…, název, jméno, e-mail, telefon"
            aria-label="Hledat"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-results"
            className="w-full bg-transparent px-2 py-1.5 text-base outline-none"
          />
        </div>
        <ul id="palette-results" role="listbox" className="max-h-[50vh] overflow-auto p-2">
          {results.map((h, i) => (
            <li key={`${h.href}-${i}`} role="option" aria-selected={i === active}>
              <button type="button" onMouseEnter={() => setActive(i)} onClick={() => go(h)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm ${i === active ? "bg-sage" : ""}`}>
                <span className="min-w-0 truncate">{h.label}</span>
                <span className="shrink-0 text-xs text-muted">{h.sub === "přejít" ? "stránka" : `${h.kind}${h.sub ? ` · ${h.sub}` : ""}`}</span>
              </button>
            </li>
          ))}
          {results.length === 0 ? <li className="px-3 py-4 text-sm text-muted">{loading ? "Hledám…" : "Nic jsme nenašli."}</li> : null}
        </ul>
      </dialog>
    </>
  );
}
