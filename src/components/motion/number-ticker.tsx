"use client";

import { useEffect, useRef, useState } from "react";

const fmt = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1 });

/** Číslo, které naběhne od nuly, když se objeví. Na serveru a při omezeném pohybu ukazuje konečnou hodnotu. */
export function NumberTicker({ value, decimals = 0, duration = 1400 }: { value: number; decimals?: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 4);
          setShown(value * eased);
          if (t < 1) frame = requestAnimationFrame(tick);
        };
        setShown(0);
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, duration]);

  const factor = 10 ** decimals;
  return (
    <span ref={ref} className="tabular-nums">
      {fmt.format(Math.round(shown * factor) / factor)}
    </span>
  );
}
