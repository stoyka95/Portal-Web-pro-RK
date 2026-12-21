import { formatDate } from "@/lib/format";

const nf = new Intl.NumberFormat("cs-CZ");

function Bar({ value, max, tone, label }: { value: number; max: number; tone: string; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <div className={`h-2.5 rounded-full ${tone}`} style={{ width: `${Math.max(1.5, (value / max) * 100)}%` }} />
      </div>
      <span className="w-28 shrink-0 whitespace-nowrap text-xs tabular-nums text-muted">{label}</span>
    </div>
  );
}

/** Vodorovné pruhy: zobrazení a poptávky po portálech. Bez JS, čitelné i při tisku. */
export function PortalBars({ rows }: { rows: { portal: string; views: number; inquiries: number }[] }) {
  if (!rows.length) return <p className="text-sm text-muted">Za zvolené období nejsou data.</p>;
  const maxViews = Math.max(1, ...rows.map((r) => r.views));
  const maxInq = Math.max(1, ...rows.map((r) => r.inquiries));
  return (
    <div className="space-y-3">
      <div className="flex gap-4 text-xs text-muted" aria-hidden>
        <span className="flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-sm bg-primary" />zobrazení</span>
        <span className="flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-sm bg-accent" />poptávky</span>
      </div>
      <dl className="space-y-3">
        {rows.map((r) => (
          <div key={r.portal}>
            <dt className="mb-1 text-sm font-medium text-ink">{r.portal}</dt>
            <dd className="space-y-1">
              <Bar value={r.views} max={maxViews} tone="bg-primary" label={`${nf.format(r.views)} zobrazení`} />
              <Bar value={r.inquiries} max={maxInq} tone="bg-accent" label={`${nf.format(r.inquiries)} ${r.inquiries === 1 ? "poptávka" : r.inquiries >= 2 && r.inquiries <= 4 ? "poptávky" : "poptávek"}`} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Sloupcový graf zobrazení po dnech (SVG), popisek pro čtečky obsahuje souhrn. */
export function DailyColumns({ rows, label = "Zobrazení po dnech" }: { rows: { day: string; views: number }[]; label?: string }) {
  if (!rows.length) return null;
  const max = Math.max(1, ...rows.map((r) => r.views));
  const w = 100 / rows.length;
  const total = rows.reduce((a, r) => a + r.views, 0);
  return (
    <figure>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-28 w-full" role="img" aria-label={`${label}: celkem ${nf.format(total)} za ${rows.length} dní`}>
        {rows.map((r, i) => {
          const h = (r.views / max) * 38;
          return (
            <rect key={r.day} x={i * w + w * 0.15} y={40 - h} width={w * 0.7} height={h} rx={0.6} className="fill-primary/80">
              <title>{`${formatDate(r.day)}: ${nf.format(r.views)}`}</title>
            </rect>
          );
        })}
      </svg>
      <figcaption className="mt-1 flex justify-between text-xs text-muted">
        <span>{formatDate(rows[0]!.day)}</span>
        <span>{label}</span>
        <span>{formatDate(rows[rows.length - 1]!.day)}</span>
      </figcaption>
    </figure>
  );
}
