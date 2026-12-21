"use client";

import { useEffect, useId, useRef, useState } from "react";

type Size = { w: number; h: number; r: number };

/** Šířka skleněné hrany a největší posun obrazu na ní (px). */
const EDGE = 16;
const BEND = 44;

/**
 * Vrstva tekutého skla pod obsahem rodiče (rodič: `relative isolate`, sdílí zaoblení).
 * Je to samostatná vrstva, aby sklo uvnitř skla (menu v hlavičce) vidělo na stránku pod sebou.
 * `lens` přidá lom na okraji; umí ho jen prohlížeče na Chromiu, jinde zůstane sklo bez lomu.
 */
export function Glass({ tone = "light", lens = false, className = "" }: { tone?: "light" | "dark" | "auto"; lens?: boolean; className?: string }) {
  const layer = useRef<HTMLSpanElement>(null);
  const id = `sklo${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [size, setSize] = useState<Size | null>(null);

  useEffect(() => {
    const el = layer.current;
    // Lom je náročnější na grafiku: jen Chromium, zařízení s myší a silnější počítač.
    if (!lens || !el || !("userAgentData" in navigator) || !window.matchMedia("(hover: hover)").matches || navigator.hardwareConcurrency < 8) return;
    const ro = new ResizeObserver(() => {
      const w = Math.round(el.offsetWidth);
      const h = Math.round(el.offsetHeight);
      if (!w || !h) return;
      const r = Math.round(Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, h / 2, w / 2));
      setSize((s) => (s && s.w === w && s.h === h && s.r === r ? s : { w, h, r }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [lens]);

  return (
    <span
      ref={layer}
      aria-hidden="true"
      className={`glass ${tone === "light" ? "" : `glass-${tone}`} ${className}`}
      style={size ? ({ "--glass-lens": `url(#${id})` } as React.CSSProperties) : undefined}
    >
      {size ? (
        <svg width="0" height="0" className="absolute">
          <filter id={id} x="0" y="0" width={size.w} height={size.h} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={lensMap(size)} x="0" y="0" width={size.w} height={size.h} result="mapa" />
            <feDisplacementMap in="SourceGraphic" in2="mapa" scale={BEND} xChannelSelector="R" yChannelSelector="B" />
          </filter>
        </svg>
      ) : null}
    </span>
  );
}

/** Mapa lomu: střed je neutrální šedá (bez posunu), okraje berou obraz víc zevnitř. */
function lensMap({ w, h, r }: Size): string {
  const inner = Math.max(0, r - EDGE / 2);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="x"><stop stop-color="#f00"/><stop offset="1" stop-color="#000"/></linearGradient><linearGradient id="y" x2="0" y2="1"><stop stop-color="#00f"/><stop offset="1" stop-color="#000"/></linearGradient><filter id="b" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="${EDGE / 3}"/></filter></defs><rect width="${w}" height="${h}" fill="url(#x)"/><rect width="${w}" height="${h}" fill="url(#y)" style="mix-blend-mode:screen"/><rect x="${EDGE / 2}" y="${EDGE / 2}" width="${Math.max(0, w - EDGE)}" height="${Math.max(0, h - EDGE)}" rx="${inner}" fill="#800080" filter="url(#b)"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
