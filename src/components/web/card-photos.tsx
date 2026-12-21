"use client";

import Image from "next/image";
import { PhotoMorph } from "@/components/motion/photo-morph";
import { useRef, useState } from "react";
import { DetailLink } from "./detail-link";
import type { PublicPhoto } from "@/server/public/types";

/** Listování 3–5 fotkami na kartě: tažení prstem (scroll-snap) nebo šipky. */
export function CardPhotos({
  photos,
  title,
  priority = false,
  slug,
}: {
  photos: PublicPhoto[];
  title: string;
  priority?: boolean;
  /** Fotka vede na detail a přechází do něj. Bez slugu (náhled v administraci) je jen fotka. */
  slug?: string;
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

  const gallery = (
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
            className="relative h-full w-full shrink-0 snap-start overflow-hidden"
          >
            {slug ? (
              <DetailLink slug={slug} tabIndex={-1} className="absolute inset-0 z-10">
                <span className="sr-only">{title}</span>
              </DetailLink>
            ) : null}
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
            className="absolute left-2 top-1/2 z-20 hidden size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-surface/95 text-ink shadow-card opacity-0 transition-opacity duration-200 group-hover/photos:opacity-100 focus-visible:opacity-100 [@media(hover:hover)]:flex"
            aria-label="Předchozí fotka"
          >
            <svg
              viewBox="0 0 20 20"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path
                d="M12 5l-5 5 5 5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => go(index + 1)}
            className="absolute right-2 top-1/2 z-20 hidden size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-surface/95 text-ink shadow-card opacity-0 transition-opacity duration-200 group-hover/photos:opacity-100 focus-visible:opacity-100 [@media(hover:hover)]:flex"
            aria-label="Další fotka"
          >
            <svg
              viewBox="0 0 20 20"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path
                d="M8 5l5 5-5 5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <p
            className="absolute right-2 bottom-2 rounded-full bg-ink/65 px-2 py-0.5 text-[11px] font-medium text-surface backdrop-blur-sm"
            aria-live="polite"
          >
            {index + 1} / {photos.length}
          </p>
        </>
      ) : null}
    </div>
  );
  return slug ? <PhotoMorph slug={slug}>{gallery}</PhotoMorph> : gallery;
}
