import type { ReactNode } from "react";

const ICONS = {
  search: <path d="M9 15.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM13.8 13.8 18 18" strokeLinecap="round" />,
  heart: <path d="M10 16.5s-6.5-3.9-6.5-8.6A3.6 3.6 0 0 1 10 5.6a3.6 3.6 0 0 1 6.5 2.3c0 4.7-6.5 8.6-6.5 8.6z" strokeLinejoin="round" />,
  compare: <path d="M3 5h6v11H3zM11 5h6v11h-6z" strokeLinejoin="round" />,
  home: <path d="M3 9.5 10 4l7 5.5V16a1 1 0 0 1-1 1h-3.5v-4.5h-5V17H4a1 1 0 0 1-1-1z" strokeLinejoin="round" />,
  alert: <path d="M10 6v5M10 14h.01M10 2.5l8 14H2z" strokeLinecap="round" strokeLinejoin="round" />,
} as const;

export function EmptyState({ title, children, icon = "search" }: { title: string; children?: ReactNode; icon?: keyof typeof ICONS }) {
  return (
    <div className="card px-6 py-14 text-center">
      <div aria-hidden="true" className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-primary-soft text-primary">
        <svg viewBox="0 0 20 20" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.7">
          {ICONS[icon]}
        </svg>
      </div>
      <h2 className="text-2xl">{title}</h2>
      {children ? <div className="mx-auto mt-3 max-w-prose text-muted">{children}</div> : null}
    </div>
  );
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3" aria-busy="true" aria-label="Načítám nabídky">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card animate-pulse p-3">
          <div className="aspect-[4/3] rounded-2xl bg-sand" />
          <div className="mt-4 h-5 w-2/3 rounded-full bg-sand" />
          <div className="mt-2 mb-2 h-4 w-1/2 rounded-full bg-sand" />
        </div>
      ))}
    </div>
  );
}
