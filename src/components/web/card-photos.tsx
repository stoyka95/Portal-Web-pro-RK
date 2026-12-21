"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import type { PublicPhoto } from "@/server/public/types";

/** Listování 3–5 fotkami na kartě: tažení prstem (scroll-snap) nebo šipky. */
export function CardPhotos({
  photos,
  title,
  priority = false,
}: {
  photos: PublicPhoto[];
  title: string;
  priority?: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  // Další fotky se načtou až při zájmu (najetí, dotyk, fokus), ne všechny hned s výpisem.
  const [armed, setArmed] = useState(false);
  const arm = () => setArmed(true);

  const go = (next: number) => {
    const el = track.current;
    if (!el) return;
    const i = (next + photos.length) % photos.length;
    el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
    setIndex(i);
  };

  if (!photos.length) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center rounded-2xl bg-sand text-sm text-muted">
        Fotky připravujeme
      </div>
    );
  }

  return (
    <div
      className="group/photos photo-zoom relative aspect-[4/3] overflow-hidden rounded-2xl bg-sand"
      onPointerEnter={arm}
      onTouchStart={arm}
      onFocus={arm}
    >
      <div
        ref={track}
        className="flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
      >
        {photos.map((p, i) => (
          <div
            key={p.src + i}
            className="relative h-full w-full shrink-0 snap-start"
          >
            {i > 0 && !armed ? null : (
              <Image
                src={p.src}
                alt={p.alt || `${title} – foto ${i + 1}`}
                fill
                sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
                className="object-cover"
                priority={priority && i === 0}
              />
            )}
          </div>
        ))}
      </div>
      {photos.length > 1 ? (
        <>
          <button
            type="button"
            onClick={() => go(index - 1)}
            className="absolute left-2 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-surface/90 text-ink shadow-card transition-opacity sm:opacity-0 sm:group-hover/photos:opacity-100 sm:focus-visible:opacity-100"
            aria-label="Předchozí fotka"
          >
            <span aria-hidden="true">‹</span>
          </button>
          <button
            type="button"
            onClick={() => go(index + 1)}
            className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-surface/90 text-ink shadow-card transition-opacity sm:opacity-0 sm:group-hover/photos:opacity-100 sm:focus-visible:opacity-100"
            aria-label="Další fotka"
          >
            <span aria-hidden="true">›</span>
          </button>
          <p
            className="absolute bottom-2 right-2 rounded-full bg-ink/70 px-2 py-0.5 text-xs text-surface"
            aria-live="polite"
          >
            {index + 1} / {photos.length}
          </p>
        </>
      ) : null}
    </div>
  );
}
