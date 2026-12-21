import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "accent" | "light";

const base =
  "group/btn inline-flex min-h-11 items-center justify-center rounded-full text-sm font-semibold transition-[background-color,color,border-color,box-shadow] duration-200 ease-rk active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60";
const variants: Record<Variant, string> = {
  primary: "bg-primary text-on-primary shadow-[0_1px_0_rgb(255_255_255/0.12)_inset,0_6px_16px_-8px_rgb(15_81_50/0.6)] hover:bg-primary-hover",
  accent: "bg-accent-strong text-on-accent shadow-[0_6px_16px_-8px_rgb(196_74_38/0.7)] hover:bg-[#a93e1f]",
  secondary: "border border-line bg-surface text-ink hover:border-ink/40",
  light: "bg-surface text-ink hover:bg-surface-muted",
  ghost: "px-3 text-primary underline-offset-4 hover:underline",
};
/** Tlačítka se šipkou mají vpravo menší odsazení, aby kroužek seděl opticky na kraji. */
const withArrow = "gap-3 py-1.5 pr-1.5 pl-6";
const plain = "gap-2 px-6 py-3";

export const buttonClass = (variant: Variant = "primary", extra = "", arrow = false) =>
  `${base} ${variants[variant]} ${variant === "ghost" ? "gap-2 py-3" : arrow ? withArrow : plain} ${extra}`;

/** Šipka v kroužku – při najetí se posune o 3 px. Bez lesku a bez nekonečné animace. */
export function Arrow({ tone = "on-dark" }: { tone?: "on-dark" | "on-light" }) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-8 shrink-0 place-items-center rounded-full ${tone === "on-dark" ? "bg-white/16" : "bg-surface-muted ring-1 ring-line"}`}
    >
      <svg viewBox="0 0 20 20" className="size-4 transition-transform duration-200 ease-rk group-hover/btn:translate-x-[3px]" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M4 10h11M11 5.5 15.5 10 11 14.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export const arrowTone = (variant: Variant) => (variant === "primary" || variant === "accent" ? "on-dark" : "on-light");

export function ButtonLink({
  href,
  children,
  variant = "primary",
  className = "",
  arrow = variant !== "ghost",
}: {
  href: ComponentProps<typeof Link>["href"];
  children: ReactNode;
  variant?: Variant;
  className?: string;
  arrow?: boolean;
}) {
  return (
    <Link href={href} className={buttonClass(variant, className, arrow)}>
      {children}
      {arrow ? <Arrow tone={arrowTone(variant)} /> : null}
    </Link>
  );
}
