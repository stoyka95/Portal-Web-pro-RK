"use client";

import { useEffect } from "react";

/**
 * Jeden observer pro celou stránku: najde prvky .reveal (i ty, co dorazí streamem)
 * a přidá jim is-visible, jakmile se objeví v okně.
 */
export function RevealObserver() {
  useEffect(() => {
    const show = (el: Element) => el.classList.add("is-visible");
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.querySelectorAll(".reveal").forEach(show);
      const mo = new MutationObserver(() => document.querySelectorAll(".reveal:not(.is-visible)").forEach(show));
      mo.observe(document.body, { childList: true, subtree: true });
      return () => mo.disconnect();
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            show(e.target);
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 },
    );
    const scan = () => document.querySelectorAll(".reveal:not(.is-visible)").forEach((el) => io.observe(el));
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);
  return null;
}
