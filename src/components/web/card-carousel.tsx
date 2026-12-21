"use client";

import { animate, type AnimationPlaybackControls } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Velký posuvný karusel: prstem, tažením myší, šipkami i klávesnicí. */
export function CardCarousel({ label, heading, children }: { label: string; heading: ReactNode; children: ReactNode }) {
  const track = useRef<HTMLUListElement>(null);
  const drag = useRef({ active: false, moved: false, startX: 0, startLeft: 0, lastX: 0, lastT: 0, velocity: 0 });
  const running = useRef<AnimationPlaybackControls | null>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  const measure = () => {
    const el = track.current;
    if (!el) return;
    const start = el.scrollLeft < 12;
    const end = el.scrollLeft > el.scrollWidth - el.clientWidth - 12;
    setEdge((e) => (e.start === start && e.end === end ? e : { start, end }));
  };

  useEffect(() => () => running.current?.stop(), []);

  const glide = (target: number) => {
    const el = track.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const step = stepWidth(el);
    const snapped = target >= max - step / 2 ? max : Math.round(target / step) * step;
    const to = Math.max(0, Math.min(max, snapped));
    running.current?.stop();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.scrollLeft = to;
      return;
    }
    el.style.scrollSnapType = "none";
    running.current = animate(el.scrollLeft, to, {
      type: "spring",
      stiffness: 140,
      damping: 26,
      onUpdate: (v) => {
        el.scrollLeft = v;
      },
      onComplete: () => {
        el.style.scrollSnapType = "";
      },
    });
  };

  const move = (dir: 1 | -1) => {
    const el = track.current;
    if (el) glide(el.scrollLeft + dir * stepWidth(el));
  };

  return (
    <div>
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-end justify-between gap-6 px-5 sm:px-6 lg:px-8">
        {heading}
        <div className="flex gap-2 max-sm:hidden">
          <CarouselButton label="Předchozí nabídky" flip disabled={edge.start} onClick={() => move(-1)} />
          <CarouselButton label="Další nabídky" disabled={edge.end} onClick={() => move(1)} />
        </div>
      </div>
      <ul
        ref={track}
        aria-label={label}
        onScroll={measure}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse" || e.button !== 0) return;
          running.current?.stop();
          const left = e.currentTarget.scrollLeft;
          drag.current = { active: true, moved: false, startX: e.clientX, startLeft: left, lastX: e.clientX, lastT: e.timeStamp, velocity: 0 };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d.active) return;
          const dx = e.clientX - d.startX;
          if (!d.moved && Math.abs(dx) > 6) {
            d.moved = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            e.currentTarget.style.scrollSnapType = "none";
          }
          if (!d.moved) return;
          const dt = Math.max(1, e.timeStamp - d.lastT);
          d.velocity = 0.7 * ((e.clientX - d.lastX) / dt) + 0.3 * d.velocity;
          d.lastX = e.clientX;
          d.lastT = e.timeStamp;
          e.currentTarget.scrollLeft = d.startLeft - dx;
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          d.active = false;
          if (d.moved) glide(e.currentTarget.scrollLeft - d.velocity * 320);
        }}
        onPointerCancel={() => {
          drag.current.active = false;
        }}
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          // Tažení není kliknutí na nabídku.
          if (!drag.current.moved) return;
          e.preventDefault();
          e.stopPropagation();
          drag.current.moved = false;
        }}
        className="carousel mt-8 sm:mt-10"
      >
        {children}
      </ul>
    </div>
  );
}

function stepWidth(el: HTMLElement): number {
  const [a, b] = Array.from(el.children) as HTMLElement[];
  return a && b ? b.offsetLeft - a.offsetLeft : el.clientWidth;
}

export function CarouselButton({
  label,
  onClick,
  flip = false,
  disabled = false,
  light = false,
}: {
  label: string;
  onClick: () => void;
  flip?: boolean;
  disabled?: boolean;
  light?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`grid size-12 cursor-pointer place-items-center rounded-full border transition-colors duration-200 disabled:cursor-default disabled:opacity-35 ${
        light ? "border-on-primary/30 text-on-primary enabled:hover:bg-on-primary enabled:hover:text-primary-deep" : "border-ink/15 bg-surface enabled:hover:bg-ink enabled:hover:text-surface"
      }`}
    >
      <svg viewBox="0 0 20 20" className={`size-5 ${flip ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M4 10h11M11 5.5 15.5 10 11 14.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
