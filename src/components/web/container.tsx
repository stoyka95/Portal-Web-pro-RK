import type { ElementType, ReactNode } from "react";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-7xl px-3 sm:px-6 lg:px-8 ${className}`}>{children}</div>;
}

type Tone = "surface" | "sage" | "sand" | "dark";
const tones: Record<Tone, string> = {
  surface: "card",
  sage: "rounded-card bg-sage",
  sand: "rounded-card bg-sand/70",
  dark: "rounded-card bg-primary-deep text-on-primary",
};

/** Karta – každá sekce webu je karta (docs/04-design.md). */
export function Card({
  children,
  className = "",
  tone = "surface",
  as: Tag = "div",
  ...rest
}: {
  children: ReactNode;
  className?: string;
  tone?: Tone;
  as?: ElementType;
  id?: string;
  "aria-labelledby"?: string;
}) {
  return (
    <Tag className={`${tones[tone]} ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

export function Eyebrow({ children, light = false }: { children: ReactNode; light?: boolean }) {
  return (
    <p
      className={`mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider ${
        light ? "bg-on-primary/10 text-on-primary" : "bg-accent/10 text-accent-strong"
      }`}
    >
      <span aria-hidden="true" className={`size-1.5 rounded-full ${light ? "bg-on-primary" : "bg-accent"}`} />
      {children}
    </p>
  );
}

export function SectionHeading({
  title,
  eyebrow,
  action,
  id,
  intro,
}: {
  title: string;
  eyebrow?: string;
  action?: ReactNode;
  id?: string;
  intro?: string;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        <h2 id={id} className="text-3xl sm:text-4xl">
          {title}
        </h2>
        {intro ? <p className="mt-3 text-muted">{intro}</p> : null}
      </div>
      {action}
    </div>
  );
}
