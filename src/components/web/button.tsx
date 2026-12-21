import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "accent" | "light";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition-[background-color,color,border-color,transform] duration-300 ease-rk active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60";
const variants: Record<Variant, string> = {
  primary: "shimmer bg-primary text-on-primary hover:bg-primary-hover",
  accent: "shimmer bg-accent text-on-accent hover:brightness-95",
  secondary: "border border-line bg-surface text-ink hover:border-primary hover:text-primary",
  light: "bg-surface/90 text-ink backdrop-blur hover:bg-surface",
  ghost: "px-3 text-primary underline-offset-4 hover:underline",
};

export const buttonClass = (variant: Variant = "primary", extra = "") => `${base} ${variants[variant]} ${extra}`;

export function ButtonLink({
  href,
  children,
  variant = "primary",
  className = "",
}: {
  href: ComponentProps<typeof Link>["href"];
  children: ReactNode;
  variant?: Variant;
  className?: string;
}) {
  return (
    <Link href={href} className={buttonClass(variant, className)}>
      {children}
    </Link>
  );
}
