"use client";

import { LazyMotion, m, useReducedMotion } from "motion/react";
import { useState, type ReactNode } from "react";
import { CarouselButton } from "./card-carousel";

const loadFeatures = () => import("@/components/motion/features").then((mod) => mod.default);

/** Balíček karet: horní kartu lze odhodit prstem nebo myší, případně listovat šipkami. */
export function CardDeck({ label, cards, light = false, className = "" }: { label: string; cards: ReactNode[]; light?: boolean; className?: string }) {
  const [top, setTop] = useState(0);
  // Karta, která právě odchází dospod, a směr odchodu.
  const [leaving, setLeaving] = useState<{ index: number; dir: 1 | -1 } | null>(null);
  const reduced = useReducedMotion();
  const n = cards.length;

  const next = (dir: 1 | -1) => {
    setLeaving({ index: top, dir });
    setTop((top + 1) % n);
  };
  const prev = () => {
    setLeaving(null);
    setTop((top - 1 + n) % n);
  };

  return (
    <LazyMotion features={loadFeatures}>
      <section aria-label={label} aria-roledescription="balíček karet">
        <ul className={`relative ${className}`}>
          {cards.map((card, i) => {
            const pos = (i - top + n) % n;
            const isTop = pos === 0;
            const depth = Math.min(pos, 3);
            const tilt = isTop ? 0 : (pos % 2 ? 1 : -1) * (1.5 + depth);
            const exits = leaving?.index === i && pos === n - 1 && !reduced;
            return (
              <m.li
                key={i}
                inert={!isTop}
                className={`absolute inset-0 touch-pan-y select-none ${isTop && n > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}
                initial={false}
                animate={{
                  x: exits ? [null, leaving.dir * 340, 0] : 0,
                  y: depth * -12,
                  scale: 1 - depth * 0.045,
                  rotate: exits ? [null, leaving.dir * 10, tilt] : tilt,
                  opacity: depth > 2 ? 0 : 1,
                  zIndex: exits ? [n + 1, n + 1, 0] : n - pos,
                }}
                transition={
                  reduced
                    ? { duration: 0 }
                    : exits
                      ? { duration: 0.6, times: [0, 0.45, 1], ease: "easeInOut" }
                      : { type: "spring", stiffness: 210, damping: 24, zIndex: { duration: 0 } }
                }
                drag={isTop && n > 1 ? "x" : false}
                dragSnapToOrigin
                dragElastic={0.7}
                dragConstraints={{ left: 0, right: 0 }}
                whileDrag={{ rotate: 3 }}
                onDragEnd={(_, info) => {
                  if (Math.abs(info.offset.x) > 90 || Math.abs(info.velocity.x) > 500) next(info.offset.x < 0 ? -1 : 1);
                }}
              >
                {card}
              </m.li>
            );
          })}
        </ul>
        {n > 1 ? (
          <div className="mt-6 flex items-center gap-2">
            <CarouselButton label="Předchozí karta" flip light={light} onClick={prev} />
            <CarouselButton label="Další karta" light={light} onClick={() => next(-1)} />
            <p aria-live="polite" className={`ml-3 text-sm tabular-nums ${light ? "opacity-80" : "text-muted"}`}>
              {top + 1} / {n}
            </p>
          </div>
        ) : null}
      </section>
    </LazyMotion>
  );
}
