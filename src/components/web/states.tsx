import type { ReactNode } from "react";

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line bg-surface px-6 py-14 text-center">
      <h2 className="text-2xl">{title}</h2>
      {children ? <div className="mx-auto mt-3 max-w-prose text-muted">{children}</div> : null}
    </div>
  );
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Načítám nabídky">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="animate-pulse">
          <div className="aspect-[4/3] rounded-md bg-sand" />
          <div className="mt-4 h-5 w-2/3 rounded-sm bg-sand" />
          <div className="mt-2 h-4 w-1/2 rounded-sm bg-sand" />
        </div>
      ))}
    </div>
  );
}
