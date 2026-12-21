"use client";

import { useLayoutEffect, useRef } from "react";

/** Kolik tmavých scén je právě pod hlavičkou. */
let under = 0;
const HEADER_LINE = 44;

function change(by: 1 | -1) {
  under += by;
  document.documentElement.toggleAttribute("data-over-dark", under > 0);
}

/** Značka tmavé plochy (rodič musí být `relative`): když je pod hlavičkou, hlavička přepne na tmavé sklo. */
export function DarkScene() {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let over = false;
    const set = (next: boolean) => {
      if (next === over) return;
      over = next;
      change(next ? 1 : -1);
    };
    const check = () => {
      const box = el.getBoundingClientRect();
      set(box.top <= HEADER_LINE && box.bottom >= HEADER_LINE);
    };
    check();
    document.documentElement.setAttribute("data-tone-ready", "");
    // Pozorovaný je jen pruh vysoký 1 px ve výšce hlavičky.
    let io: IntersectionObserver;
    const watch = () => {
      io = new IntersectionObserver(([entry]) => set(entry.isIntersecting), {
        rootMargin: `-${HEADER_LINE}px 0px -${Math.max(0, window.innerHeight - HEADER_LINE - 1)}px 0px`,
      });
      io.observe(el);
    };
    const rewatch = () => {
      io.disconnect();
      watch();
    };
    watch();
    window.addEventListener("resize", rewatch);
    return () => {
      window.removeEventListener("resize", rewatch);
      io.disconnect();
      set(false);
    };
  }, []);

  return <span ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10" />;
}
