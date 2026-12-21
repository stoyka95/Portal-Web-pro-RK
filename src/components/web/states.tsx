import type { ReactNode } from "react";

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card px-6 py-14 text-center">
      <div aria-hidden="true" className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-sage text-2xl text-primary">
        ⌕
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
