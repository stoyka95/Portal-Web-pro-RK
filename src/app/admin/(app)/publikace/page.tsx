import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { OWN_WEB, dailyViews, publicationMatrix, publicationStatusLabel, statsByPortal } from "@/server/admin/portals";
import { DailyColumns, PortalBars } from "@/components/admin/charts";
import { Empty, PageHeader, Panel, btn, inputBase } from "@/components/admin/ui";
import { formatDate } from "@/lib/format";
import { pragueDayOffset } from "@/lib/time";

export const metadata: Metadata = { title: "Publikace" };

const cellTone: Record<string, string> = {
  published: "bg-[#e3efe6] text-[#24583a]", error: "bg-[#fbeee9] text-[#9a3412]", queued: "bg-[#fdf3dc] text-[#7a5300]",
  withdrawn: "bg-surface-muted text-muted", expired: "bg-[#fdf3dc] text-[#7a5300]", none: "text-muted",
};

export default async function PublicationsPage({ searchParams }: { searchParams: Promise<{ moje?: string; chyby?: string; dni?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await getDb();
  const days = sp.dni === "7" ? 7 : sp.dni === "90" ? 90 : 30;
  const to = pragueDayOffset(-1);
  const from = pragueDayOffset(-days);
  const onlyMine = sp.moje === "1" || (sp.moje === undefined && user.role === "broker");
  const [matrix, stats, daily] = await Promise.all([
    publicationMatrix(db, user, onlyMine, sp.chyby === "1"),
    statsByPortal(db, from, to),
    dailyViews(db, from, to),
  ]);
  const errors = matrix.rows.reduce((a, r) => a + r.cells.filter((c) => c?.status === "error").length, 0);
  return (
    <>
      <PageHeader title="Publikace" eyebrow="Kde je který inzerát">
        Zveřejněné a rezervované nabídky proti portálům. Publikovat, aktualizovat a stahovat můžete v záložce Publikace u nabídky.
      </PageHeader>
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <Panel>
          <form className="mb-4 flex flex-wrap items-center gap-3 text-sm">
            <label><span className="sr-only">Nabídky</span>
              <select name="moje" defaultValue={onlyMine ? "1" : "0"} className={inputBase}>
                <option value="1">moje nabídky</option>
                <option value="0">všechny nabídky</option>
              </select>
            </label>
            <label className="flex items-center gap-2"><input type="checkbox" name="chyby" value="1" defaultChecked={sp.chyby === "1"} /> jen s chybou</label>
            <input type="hidden" name="dni" value={days} />
            <button className={btn("secondary")}>Filtrovat</button>
            {errors ? <span className="ml-auto rounded-full bg-[#fbeee9] px-3 py-1 text-xs font-semibold text-[#9a3412]">{errors} {errors === 1 ? "chyba" : errors < 5 ? "chyby" : "chyb"}</span> : null}
          </form>
          {matrix.rows.length === 0 ? <Empty>Žádné nabídky pro tento filtr.</Empty> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                    <th className="py-2 pr-3 font-semibold">Nabídka</th>
                    {matrix.portals.map((p) => <th key={p.id} className="px-2 py-2 text-center font-semibold">{p.name}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {matrix.rows.map((r) => (
                    <tr key={r.id} className="border-b border-line/70 last:border-0">
                      <td className="py-2 pr-3">
                        <Link href={`/admin/nabidky/${r.id}?tab=publikace`} className="font-semibold text-primary hover:underline">{r.ref}</Link>
                        <span className="block max-w-[240px] truncate text-xs text-muted">{r.title}</span>
                      </td>
                      {r.cells.map((c, i) => {
                        const own = matrix.portals[i]!.code === OWN_WEB;
                        const status = own ? "published" : c?.status ?? "none";
                        return (
                          <td key={i} className="px-2 py-2 text-center">
                            <span title={c?.lastError ?? undefined} className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${cellTone[status] ?? ""}`}>
                              {status === "none" ? "—" : publicationStatusLabel[status] ?? status}
                            </span>
                            {c?.status === "error" && c.lastError ? <span className="mt-0.5 block max-w-[160px] text-left text-[11px] leading-tight text-danger">{c.lastError}</span> : null}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        <aside className="space-y-4">
          <Panel title="Zobrazení a poptávky" actions={
            <nav className="flex gap-1 text-xs" aria-label="Období">
              {[7, 30, 90].map((d) => (
                <Link key={d} href={`/admin/publikace?dni=${d}${sp.moje ? `&moje=${sp.moje}` : ""}`} aria-current={d === days ? "page" : undefined}
                  className={`rounded-full px-2.5 py-1 ${d === days ? "bg-primary text-on-primary" : "text-muted hover:text-primary"}`}>{d} dní</Link>
              ))}
            </nav>
          }>
            <p className="mb-3 text-xs text-muted">{formatDate(from)} – {formatDate(to)}, všechny nabídky</p>
            <PortalBars rows={stats} />
          </Panel>
          <Panel title="Průběh"><DailyColumns rows={daily} /></Panel>
        </aside>
      </div>
    </>
  );
}
