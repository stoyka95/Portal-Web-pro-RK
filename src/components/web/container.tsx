import type { ReactNode } from "react";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 ${className}`}>{children}</div>;
}

export function SectionHeading({
  title,
  eyebrow,
  action,
  id,
}: {
  title: string;
  eyebrow?: string;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow ? <p className="mb-2 text-sm font-medium uppercase tracking-wider text-accent">{eyebrow}</p> : null}
        <h2 id={id} className="text-3xl sm:text-4xl">
          {title}
        </h2>
      </div>
      {action}
    </div>
  );
}
