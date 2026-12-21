"use client";

import Image from "next/image";
import { useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { useRef, type ReactNode } from "react";
import { DarkScene } from "./dark-scene";

/**
 * Úvod: dveře do domu. Při načtení se pootevřou, při scrollu se rozšíří přes celou obrazovku.
 * Průběh je v CSS proměnné --p (0 = dveře, 1 = celá obrazovka); vzhled řeší globals.css.
 */
export function HeroDoor({ photo, intro, inside }: { photo: string; intro: ReactNode; inside: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: root, offset: ["start start", "end end"] });
  const p = useTransform(scrollYProgress, [0, 0.72], [0, 1]);

  useMotionValueEvent(p, "change", (value) => {
    root.current?.style.setProperty("--p", value.toFixed(4));
    root.current?.toggleAttribute("data-inside", value > 0.4);
  });

  return (
    <section ref={root} aria-labelledby="hero-nadpis" className="door-hero isolate">
      <DarkScene />
      <div className="door-stage">
        <div className="door-glow" aria-hidden="true" />
        <div className="door-photo" aria-hidden="true">
          <Image src={photo} alt="" fill priority sizes="100vw" className="object-cover" />
        </div>
        <div
          className="door-intro"
          onFocusCapture={() => {
            // Klávesnicí se dá vrátit k hledání i ve chvíli, kdy ho fotka překrývá.
            if (root.current?.hasAttribute("data-inside")) window.scrollTo({ top: root.current.offsetTop });
          }}
        >
          {intro}
        </div>
        <div className="door-inside">{inside}</div>
      </div>
    </section>
  );
}
