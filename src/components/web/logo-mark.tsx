import { MARK } from "@/lib/brand-mark";

/** Značka kanceláře. Dům má barvu textu, klíč akcent; na tmavém pozadí `light`. */
export function LogoMark({ className = "h-8 w-auto", light = false }: { className?: string; light?: boolean }) {
  return (
    <svg viewBox={MARK.viewBox} className={`shrink-0 ${className}`} fill="none" strokeWidth={MARK.stroke} strokeMiterlimit="10" aria-hidden="true">
      <path stroke="currentColor" d={MARK.house} />
      <g className={light ? "stroke-[#ee8a63]" : "logo-key stroke-accent-strong"}>
        <circle {...MARK.ring} />
        <path strokeLinecap="round" d={MARK.shaft} />
        <path d={MARK.teeth} />
      </g>
    </svg>
  );
}
