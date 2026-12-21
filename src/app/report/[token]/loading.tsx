export default function Loading() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-12" aria-busy>
      <div className="mb-6 h-10 w-2/3 animate-pulse rounded-xl bg-sand" />
      <div className="grid gap-4 sm:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-28 animate-pulse rounded-3xl bg-sand" />)}</div>
    </main>
  );
}
