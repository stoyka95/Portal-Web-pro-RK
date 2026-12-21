import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { isStaffAll } from "@/server/auth/permissions";
import { Forbidden } from "@/components/admin/forbidden";
import { contactName, findDuplicates } from "@/server/admin/contacts";
import { mergeAction } from "../actions";
import { ActionForm } from "@/components/admin/action-form";
import { Empty, PageHeader, Panel } from "@/components/admin/ui";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Duplicitní kontakty" };

export default async function DuplicatesPage() {
  const user = await requireUser();
  if (!isStaffAll(user)) return <Forbidden message="Duplicity slučuje administrátor nebo asistentka." />;
  const groups = await findDuplicates(await getDb(), user);
  return (
    <>
      <p className="mb-2 text-sm"><Link href="/admin/kontakty" className="text-primary hover:underline">← Kontakty</Link></p>
      <PageHeader title="Duplicitní kontakty">Sloučením se přesunou poptávky, obchody, smlouvy, dokumenty i historie. Prázdné údaje se doplní z duplicity.</PageHeader>
      {groups.length === 0 ? <Empty>Žádné duplicity podle e-mailu ani telefonu.</Empty> : (
        <div className="space-y-3">
          {groups.slice(0, 50).map((g) => {
            const [keep, ...rest] = g.contacts;
            return (
              <Panel key={g.contacts.map((c) => c.id).join()} title={`${contactName(keep!)} – ${g.reason}`}>
                <ul className="mb-3 space-y-1 text-sm">
                  {g.contacts.map((c, i) => (
                    <li key={c.id}>
                      <Link href={`/admin/kontakty/${c.id}`} className="text-primary hover:underline">{contactName(c)}</Link>
                      <span className="text-muted"> · {c.email ?? "—"} · {c.phone ?? "—"} · založen {formatDate(c.createdAt)}{i === 0 ? " · ponechá se" : ""}</span>
                    </li>
                  ))}
                </ul>
                {rest.map((d) => (
                  <ActionForm key={d.id} action={mergeAction} className="inline-block" submitLabel={`Sloučit „${contactName(d)}“ do nejstaršího`} pendingLabel="Slučuji…">
                    <input type="hidden" name="keep" value={keep!.id} />
                    <input type="hidden" name="drop" value={d.id} />
                  </ActionForm>
                ))}
              </Panel>
            );
          })}
        </div>
      )}
    </>
  );
}
