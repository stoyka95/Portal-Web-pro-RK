"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { moveInquiryAction } from "@/app/admin/(app)/poptavky/actions";

export type BoardCard = {
  id: string;
  status: string;
  contactName: string;
  propertyTitle: string | null;
  propertyRef: string | null;
  kindLabel: string;
  sourceLabel: string;
  waiting: string | null;
  assigneeName: string | null;
  canWrite: boolean;
};

/** Kanban poptávek: přetažení karty mezi sloupci, nebo výběr stavu na kartě (klávesnice, telefon). */
export function InquiryBoard({ columns, cards }: { columns: { key: string; label: string }[]; cards: BoardCard[] }) {
  const [optimistic, applyMove] = useOptimistic(cards, (state, m: { id: string; status: string }) =>
    state.map((c) => (c.id === m.id ? { ...c, status: m.status } : c)),
  );
  const [error, setError] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [, start] = useTransition();

  const move = (id: string, status: string) =>
    start(async () => {
      applyMove({ id, status });
      const r = await moveInquiryAction(id, status);
      setError(r.ok ? null : r.message);
    });

  return (
    <>
      {error ? <p role="alert" className="mb-3 rounded-xl bg-[#fbeee9] px-3 py-2 text-sm text-[#8a2c0d]">{error}</p> : null}
      <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        <div className="grid w-max auto-cols-[minmax(250px,1fr)] grid-flow-col gap-3 xl:w-full">
          {columns.map((col) => {
            const list = optimistic.filter((c) => c.status === col.key);
            return (
              <section
                key={col.key}
                aria-label={col.label}
                onDragOver={(e) => {
                  if (!dragId) return;
                  e.preventDefault();
                  setOver(col.key);
                }}
                onDragLeave={() => setOver((o) => (o === col.key ? null : o))}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragId) move(dragId, col.key);
                  setDragId(null);
                  setOver(null);
                }}
                className={`flex min-h-64 flex-col rounded-[22px] border p-2.5 transition-colors ${over === col.key ? "border-primary bg-sage/50" : "border-line bg-surface-muted"}`}
              >
                <h2 className="flex items-center justify-between px-1.5 pb-2 text-sm font-semibold text-ink">
                  {col.label}
                  <span className="rounded-full bg-surface px-2 text-xs text-muted">{list.length}</span>
                </h2>
                <ul className="flex flex-1 flex-col gap-2">
                  {list.map((c) => (
                    <li
                      key={c.id}
                      draggable={c.canWrite}
                      onDragStart={() => setDragId(c.id)}
                      onDragEnd={() => setDragId(null)}
                      className={`rounded-2xl border border-line bg-surface p-3 text-sm shadow-[0_1px_0_rgba(19,38,29,0.05)] ${c.canWrite ? "cursor-grab active:cursor-grabbing" : "opacity-80"}`}
                    >
                      <Link href={`/admin/poptavky/${c.id}`} className="block font-semibold text-ink hover:text-primary">{c.contactName}</Link>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted">{c.propertyTitle ? `${c.propertyRef} · ${c.propertyTitle}` : c.kindLabel}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="rounded-full bg-sand px-2 py-0.5">{c.sourceLabel}</span>
                        {c.waiting ? <span className="rounded-full bg-[#f8dcd3] px-2 py-0.5 font-semibold text-[#8a2c0d]">čeká {c.waiting}</span> : null}
                        <span className="text-muted">{c.assigneeName ?? "nepřiřazeno"}</span>
                      </div>
                      {c.canWrite ? (
                        <label className="mt-2 block">
                          <span className="sr-only">Přesunout poptávku {c.contactName}</span>
                          <select value={c.status} onChange={(e) => move(c.id, e.target.value)} className="w-full rounded-lg border border-line bg-surface-muted px-2 py-1 text-xs">
                            {columns.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
                          </select>
                        </label>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}
