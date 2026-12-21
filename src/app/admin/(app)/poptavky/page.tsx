import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import {
  assigneeOptions,
  INQUIRY_STATUSES,
  inquiryKindLabel,
  inquiryStatusLabel,
  listInquiries,
  medianFirstResponse,
  sourceLabel,
} from "@/server/admin/inquiries";
import { InquiryBoard } from "@/components/admin/inquiry-board";
import { InquiryStatusPill, waitingFor } from "@/components/admin/status";
import { Empty, PageHeader, Panel, Table, btn, inputBase } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Poptávky" };

type SP = { q?: string; prirazeno?: string; druh?: string; stav?: string; pohled?: string };

export default async function InquiriesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await getDb();
  const view = sp.pohled === "tabulka" ? "tabulka" : "kanban";
  const [rows, users, median] = await Promise.all([
    listInquiries(db, user, { q: sp.q, assigned: sp.prirazeno, kind: sp.druh, status: view === "tabulka" ? sp.stav : undefined }),
    assigneeOptions(db),
    medianFirstResponse(db, user),
  ]);
  const link = (patch: Partial<SP>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter((e): e is [string, string] => Boolean(e[1])));
    return `/admin/poptavky${p.size ? `?${p}` : ""}`;
  };
  return (
    <>
      <PageHeader
        title="Poptávky"
        eyebrow="Zájemci a leady"
        actions={
          <div className="flex rounded-full border border-line bg-surface p-1 text-sm">
            <Link href={link({ pohled: undefined })} aria-current={view === "kanban" ? "page" : undefined} className="rounded-full px-3 py-1 aria-[current=page]:bg-primary aria-[current=page]:text-on-primary">Kanban</Link>
            <Link href={link({ pohled: "tabulka" })} aria-current={view === "tabulka" ? "page" : undefined} className="rounded-full px-3 py-1 aria-[current=page]:bg-primary aria-[current=page]:text-on-primary">Tabulka</Link>
          </div>
        }
      >
        {rows.length} poptávek · medián první odpovědi za 30 dní: <strong className="text-ink">{median === null ? "—" : median < 60 ? `${median} min` : `${(Math.round(median / 6) / 10).toLocaleString("cs-CZ")} h`}</strong>
        {user.role === "broker" ? " · vidíte své a nepřiřazené" : ""}
      </PageHeader>

      <form className="mb-4 flex flex-wrap items-end gap-2" role="search">
        {view === "tabulka" ? <input type="hidden" name="pohled" value="tabulka" /> : null}
        <input name="q" defaultValue={sp.q} placeholder="Jméno, e-mail, nabídka, text…" className={`${inputBase} min-w-48 flex-1`} aria-label="Hledat" />
        <select name="prirazeno" defaultValue={sp.prirazeno ?? ""} className={inputBase} aria-label="Přiřazení">
          <option value="">Všechny</option>
          <option value="ja">Moje</option>
          <option value="nikdo">Nepřiřazené</option>
          {user.role !== "broker" ? users.filter((u) => u.role !== "assistant").map((u) => <option key={u.id} value={u.id}>{u.first} {u.last}</option>) : null}
        </select>
        <select name="druh" defaultValue={sp.druh ?? ""} className={inputBase} aria-label="Druh">
          <option value="">Všechny druhy</option>
          {Object.entries(inquiryKindLabel).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        {view === "tabulka" ? (
          <select name="stav" defaultValue={sp.stav ?? ""} className={inputBase} aria-label="Stav">
            <option value="">Všechny stavy</option>
            {INQUIRY_STATUSES.map((s) => <option key={s} value={s}>{inquiryStatusLabel[s]}</option>)}
          </select>
        ) : null}
        <button className={btn("secondary")}>Filtrovat</button>
      </form>

      {view === "kanban" ? (
        <InquiryBoard
          columns={INQUIRY_STATUSES.map((s) => ({ key: s, label: inquiryStatusLabel[s] }))}
          cards={rows.map((r) => ({
            id: r.id, status: r.status, contactName: r.contactName, propertyTitle: r.propertyTitle, propertyRef: r.propertyRef,
            kindLabel: inquiryKindLabel[r.kind] ?? r.kind, sourceLabel: sourceLabel[r.source] ?? r.source,
            waiting: r.status === "new" && !r.firstResponseAt ? waitingFor(r.createdAt) : null,
            assigneeName: r.assigneeName, canWrite: r.canWrite,
          }))}
        />
      ) : (
        <Panel>
          {rows.length === 0 ? <Empty>Žádné poptávky neodpovídají výběru.</Empty> : (
            <Table head={["Zájemce", "Nabídka / druh", "Stav", "Zdroj", "Přiřazeno", "Přijato", "Čeká"]}>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><Link href={`/admin/poptavky/${r.id}`} className="font-semibold text-primary hover:underline">{r.contactName}</Link></td>
                  <td className="max-w-xs truncate">{r.propertyTitle ? `${r.propertyRef} · ${r.propertyTitle}` : inquiryKindLabel[r.kind]}</td>
                  <td><InquiryStatusPill status={r.status} /></td>
                  <td>{sourceLabel[r.source] ?? r.source}</td>
                  <td>{r.assigneeName ?? <span className="text-muted">—</span>}</td>
                  <td className="whitespace-nowrap text-muted">{formatDateTime(r.createdAt)}</td>
                  <td className="whitespace-nowrap">{r.status === "new" && !r.firstResponseAt ? <span className="font-semibold text-danger">{waitingFor(r.createdAt)}</span> : "—"}</td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
      )}
    </>
  );
}
