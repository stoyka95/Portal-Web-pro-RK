"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  deleteMediaAction,
  reorderMediaAction,
  setCoverAction,
  updateAltAction,
  uploadPhotosAction,
} from "@/app/admin/(app)/nabidky/actions";
import type { ActionResult } from "@/server/admin/form-data";
import { btn, inputClass } from "./ui";

export type ManagedMedia = { id: string; path: string; alt: string | null; isCover: boolean; kind: string };

/**
 * Fotky nabídky: nahrání (i přetažením souborů), pořadí přetažením nebo šipkami,
 * titulní fotka, popisky (alt) a hromadné mazání.
 */
export function PhotoManager({ propertyId, initial, canEdit }: { propertyId: string; initial: ManagedMedia[]; canEdit: boolean }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dragId, setDragId] = useState<string | null>(null);
  const [message, setMessage] = useState<ActionResult<unknown> | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  // Po obnovení dat ze serveru (nahrání, smazání) převezmeme nový seznam.
  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setItems(initial);
  }

  const run = (fn: () => Promise<ActionResult<unknown>>) =>
    start(async () => {
      const r = await fn();
      setMessage(r);
      router.refresh();
    });

  const persistOrder = (next: ManagedMedia[]) => {
    setItems(next);
    run(() => reorderMediaAction(propertyId, next.map((m) => m.id)));
  };

  const move = (id: string, delta: number) => {
    const i = items.findIndex((m) => m.id === id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= items.length) return;
    const next = [...items];
    const [it] = next.splice(i, 1);
    next.splice(j, 0, it!);
    persistOrder(next);
  };

  const upload = (files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!list.length) return;
    const fd = new FormData();
    for (const f of list) fd.append("files", f);
    run(() => uploadPhotosAction(propertyId, null, fd));
  };

  const photos = items.filter((m) => m.kind === "photo").length;

  return (
    <div className="space-y-4">
      {canEdit ? (
        <div
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes("Files")) {
              e.preventDefault();
              setDropActive(true);
            }
          }}
          onDragLeave={() => setDropActive(false)}
          onDrop={(e) => {
            if (!e.dataTransfer.files.length) return;
            e.preventDefault();
            setDropActive(false);
            upload(e.dataTransfer.files);
          }}
          className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-6 text-center text-sm transition-colors ${dropActive ? "border-primary bg-sage/50" : "border-line bg-surface-muted"}`}
        >
          <p className="text-ink">Přetáhněte sem fotky, nebo</p>
          <button type="button" className={btn("primary")} onClick={() => fileRef.current?.click()} disabled={pending}>
            {pending ? "Pracuji…" : "Vybrat soubory"}
          </button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => e.target.files && upload(e.target.files)} />
          <p className="text-xs text-muted">JPG, PNG nebo WebP do 10 MB, najednou až 20 souborů. Pro zveřejnění jsou potřeba aspoň 3 fotky.</p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-muted">
          {photos} {photos === 1 ? "fotka" : photos < 5 && photos > 0 ? "fotky" : "fotek"}
          {canEdit ? " · pořadí změníte přetažením nebo šipkami" : ""}
        </p>
        {canEdit && selected.size ? (
          <button
            type="button"
            className={btn("danger", "px-3 py-1.5")}
            disabled={pending}
            onClick={() => {
              if (!confirm(`Opravdu smazat ${selected.size} ${selected.size === 1 ? "fotku" : "fotky"}?`)) return;
              const ids = [...selected];
              setSelected(new Set());
              run(() => deleteMediaAction(propertyId, ids));
            }}
          >
            Smazat vybrané ({selected.size})
          </button>
        ) : null}
      </div>

      <p aria-live="polite" className={`min-h-5 text-sm ${message && !message.ok ? "font-medium text-danger" : "text-success"}`}>
        {message?.message ?? ""}
      </p>

      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">Zatím žádné fotky.</p>
      ) : (
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {items.map((m, i) => (
            <li
              key={m.id}
              draggable={canEdit}
              onDragStart={(e) => {
                setDragId(m.id);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragEnd={() => setDragId(null)}
              onDragOver={(e) => {
                if (!dragId || dragId === m.id) return;
                e.preventDefault();
                const from = items.findIndex((x) => x.id === dragId);
                const to = items.findIndex((x) => x.id === m.id);
                if (from < 0 || to < 0) return;
                const next = [...items];
                const [it] = next.splice(from, 1);
                next.splice(to, 0, it!);
                setItems(next);
              }}
              onDrop={(e) => {
                if (!dragId) return;
                e.preventDefault();
                setDragId(null);
                persistOrder(items);
              }}
              className={`group overflow-hidden rounded-2xl border bg-surface transition-shadow ${dragId === m.id ? "border-primary opacity-60" : "border-line"} ${m.isCover ? "ring-2 ring-accent" : ""}`}
            >
              <div className={`relative aspect-[4/3] bg-sand ${canEdit ? "cursor-grab active:cursor-grabbing" : ""}`}>
                <Image src={m.path} alt={m.alt ?? ""} fill sizes="(min-width: 1280px) 20vw, (min-width: 640px) 30vw, 50vw" className="object-cover" draggable={false} />
                <span className="absolute left-2 top-2 rounded-full bg-primary-deep/80 px-2 py-0.5 text-xs font-semibold text-white">{i + 1}</span>
                {m.isCover ? <span className="absolute right-2 top-2 rounded-full bg-accent-strong px-2 py-0.5 text-xs font-semibold text-on-accent">Titulní</span> : null}
                {m.kind !== "photo" ? <span className="absolute bottom-2 left-2 rounded-full bg-surface/90 px-2 py-0.5 text-xs">Půdorys</span> : null}
              </div>
              <div className="space-y-2 p-2.5">
                <label className="block">
                  <span className="sr-only">Popisek fotky {i + 1}</span>
                  <input
                    defaultValue={m.alt ?? ""}
                    disabled={!canEdit}
                    placeholder="Popisek pro nevidomé a vyhledávače"
                    className={`${inputClass} px-2 py-1.5 text-xs`}
                    onBlur={(e) => {
                      if (e.target.value.trim() !== (m.alt ?? "")) run(() => updateAltAction(propertyId, m.id, e.target.value));
                    }}
                  />
                </label>
                {canEdit ? (
                  <div className="flex items-center justify-between gap-1">
                    <label className="flex items-center gap-1.5 text-xs text-muted">
                      <input
                        type="checkbox"
                        checked={selected.has(m.id)}
                        onChange={(e) => {
                          const s = new Set(selected);
                          if (e.target.checked) s.add(m.id);
                          else s.delete(m.id);
                          setSelected(s);
                        }}
                      />
                      Vybrat
                    </label>
                    <span className="flex gap-1">
                      <button type="button" aria-label={`Posunout fotku ${i + 1} dopředu`} disabled={i === 0 || pending} onClick={() => move(m.id, -1)} className="grid h-7 w-7 place-items-center rounded-full border border-line text-xs hover:border-primary disabled:opacity-40">←</button>
                      <button type="button" aria-label={`Posunout fotku ${i + 1} dozadu`} disabled={i === items.length - 1 || pending} onClick={() => move(m.id, 1)} className="grid h-7 w-7 place-items-center rounded-full border border-line text-xs hover:border-primary disabled:opacity-40">→</button>
                      {!m.isCover && m.kind === "photo" ? (
                        <button type="button" disabled={pending} onClick={() => run(() => setCoverAction(propertyId, m.id))} className="rounded-full border border-line px-2 text-xs hover:border-accent hover:text-accent-strong">Titulní</button>
                      ) : null}
                    </span>
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
