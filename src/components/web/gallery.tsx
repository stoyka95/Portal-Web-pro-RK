"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { plural } from "@/lib/format";
import { PhotoMorph } from "@/components/motion/photo-morph";
import type { PublicPhoto } from "@/server/public/types";

/** Mozaika 1 velká + 4 malé a lightbox (dialog, šipky, Esc). */
export function Gallery({ photos, title, slug }: { photos: PublicPhoto[]; title: string; slug: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);

  const open = (i: number) => {
    setIndex(i);
    dialog.current?.showModal();
  };
  const step = useCallback((d: number) => setIndex((i) => (i + d + photos.length) % photos.length), [photos.length]);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if (!el.open) return;
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);

  if (!photos.length) {
    return <div className="flex aspect-[16/9] items-center justify-center rounded-lg bg-sand text-muted">Fotky připravujeme</div>;
  }
  const alt = (i: number) => photos[i].alt || `${title} – foto ${i + 1}`;
  const tiles = photos.slice(1, 5);

  return (
    <>
      <div className="grid gap-2 sm:grid-cols-4 sm:grid-rows-2">
        <PhotoMorph slug={slug}>
        <button
          type="button"
          onClick={() => open(0)}
          className={`relative aspect-[4/3] cursor-zoom-in overflow-hidden rounded-lg bg-sand sm:row-span-2 sm:aspect-auto sm:min-h-[26rem] ${tiles.length ? "sm:col-span-2 sm:rounded-r-none" : "sm:col-span-4"}`}
          aria-label={`Zvětšit: ${alt(0)}`}
        >
          <Image src={photos[0].src} alt={alt(0)} fill priority sizes="(min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-500 hover:scale-[1.02]" />
        </button>
        </PhotoMorph>
        {tiles.map((p, k) => {
          const i = k + 1;
          const last = i === 4 && photos.length > 5;
          // Méně než 5 fotek: dlaždice se roztáhnou, aby v mřížce nezůstala díra.
          const span =
            tiles.length === 1
              ? "sm:col-span-2 sm:row-span-2 sm:aspect-auto sm:rounded-r-lg"
              : tiles.length === 2
                ? "sm:col-span-2 sm:aspect-auto"
                : tiles.length === 3 && i === 3
                  ? "sm:col-span-2 sm:aspect-auto sm:rounded-br-lg"
                  : "";
          return (
            <button
              key={p.src + i}
              type="button"
              onClick={() => open(i)}
              className={`relative hidden aspect-[4/3] cursor-zoom-in overflow-hidden bg-sand sm:block ${i === 2 || (tiles.length === 2 && i === 1) ? "sm:rounded-tr-lg" : ""} ${i === 4 || (tiles.length === 2 && i === 2) ? "sm:rounded-br-lg" : ""} ${span}`}
              aria-label={last ? `Zobrazit všech ${photos.length} fotek` : `Zvětšit: ${alt(i)}`}
            >
              <Image src={p.src} alt={alt(i)} fill sizes="25vw" className="object-cover transition-transform duration-500 hover:scale-[1.03]" />
              {last ? (
                <span className="absolute inset-0 flex items-center justify-center bg-ink/55 font-semibold text-surface">
                  +{photos.length - 4} {plural(photos.length - 4, "fotka", "fotky", "fotek")}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <button type="button" onClick={() => open(0)} className="mt-3 cursor-pointer text-sm font-semibold text-primary underline-offset-4 hover:underline">
        Zobrazit všech {photos.length} {plural(photos.length, "fotku", "fotky", "fotek")}
      </button>

      <dialog
        ref={dialog}
        aria-label={`Fotogalerie: ${title}`}
        className="m-auto h-dvh max-h-none w-screen max-w-none bg-ink/95 p-0 text-surface backdrop:bg-ink/80"
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between px-4 py-3 text-sm">
            <p aria-live="polite">
              {index + 1} / {photos.length}
            </p>
            <button type="button" onClick={() => dialog.current?.close()} className="cursor-pointer rounded-full px-3 py-2 hover:bg-surface/10">
              Zavřít ✕
            </button>
          </div>
          <div className="relative flex-1">
            <Image src={photos[index].src} alt={alt(index)} fill sizes="100vw" className="object-contain" />
            <button type="button" onClick={() => step(-1)} aria-label="Předchozí fotka" className="absolute left-2 top-1/2 h-12 w-12 -translate-y-1/2 cursor-pointer rounded-full bg-surface/15 text-2xl hover:bg-surface/25">
              ‹
            </button>
            <button type="button" onClick={() => step(1)} aria-label="Další fotka" className="absolute right-2 top-1/2 h-12 w-12 -translate-y-1/2 cursor-pointer rounded-full bg-surface/15 text-2xl hover:bg-surface/25">
              ›
            </button>
          </div>
          <p className="px-4 py-3 text-center text-sm opacity-80">{alt(index)}</p>
        </div>
      </dialog>
    </>
  );
}
