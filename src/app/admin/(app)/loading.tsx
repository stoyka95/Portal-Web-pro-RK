/** Kostra stránky administrace během načítání (okamžitá navigace). */
export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-pulse space-y-4">
      <span className="sr-only">Načítám…</span>
      <div className="h-4 w-28 rounded-full bg-sand" />
      <div className="h-9 w-72 max-w-full rounded-full bg-sand" />
      <div className="h-64 rounded-[22px] border border-line bg-surface" />
    </div>
  );
}
