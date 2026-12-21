import type { Metadata } from "next";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { ForbiddenError } from "@/server/auth/types";
import { ROLES, getSettingsOverview, roleLabel } from "@/server/admin/settings";
import {
  portalActiveAction, saveAgencyAction, saveAmlAction, saveBookingAction, saveBranchAction, templateReviewedAction, userActiveAction, userBranchAction, userRoleAction,
} from "./actions";
import { ActionForm } from "@/components/admin/action-form";
import { Forbidden } from "@/components/admin/forbidden";
import { QuickCheck, QuickSelect } from "@/components/admin/quick-controls";
import { Field, PageHeader, Panel, Pill, Table, inputClass } from "@/components/admin/ui";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Nastavení" };

const DAYS: [number, string][] = [[1, "Po"], [2, "Út"], [3, "St"], [4, "Čt"], [5, "Pá"], [6, "So"], [7, "Ne"]];

export default async function SettingsPage() {
  const user = await requireUser();
  let s;
  try {
    s = await getSettingsOverview(await getDb(), user);
  } catch (e) {
    if (e instanceof ForbiddenError) return <Forbidden message="Nastavení může měnit jen administrátor." />;
    throw e;
  }
  const branchOpts: [string, string][] = [["", "bez pobočky"], ...s.branches.map((b) => [b.id, b.name] as [string, string])];
  return (
    <>
      <PageHeader title="Nastavení" eyebrow="Jen pro administrátora">Každá změna se zapisuje do auditu.</PageHeader>
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Uživatelé a role" className="xl:col-span-2">
          <Table head={["Jméno", "E-mail", "Role", "Pobočka", "Aktivní"]}>
            {s.users.map((u) => {
              const self = u.id === user.id;
              return (
                <tr key={u.id}>
                  <td className="font-semibold">{u.firstName} {u.lastName}{self ? <span className="ml-1.5"><Pill>vy</Pill></span> : null}</td>
                  <td className="text-muted">{u.email}</td>
                  <td className="min-w-40">
                    {self ? roleLabel[u.role] : <QuickSelect label="Role" value={u.role} options={ROLES.map((r) => [r, roleLabel[r]!])} action={userRoleAction.bind(null, u.id)} hideLabel />}
                  </td>
                  <td className="min-w-44"><QuickSelect label="Pobočka" value={u.branchId ?? ""} options={branchOpts} action={userBranchAction.bind(null, u.id)} hideLabel /></td>
                  <td>{self ? "ano" : <QuickCheck checked={u.active} label={u.active ? "aktivní" : "vypnutý"} action={userActiveAction.bind(null, u.id)} strike={false} />}</td>
                </tr>
              );
            })}
          </Table>
          <p className="mt-2 text-xs text-muted">Vlastní roli ani účet měnit nemůžete; vždy musí zůstat aspoň jeden aktivní administrátor. Nové účty vznikají až s ostrým přihlášením (etapa 7).</p>
        </Panel>

        <Panel title="Kancelář">
          <ActionForm action={saveAgencyAction} submitLabel="Uložit" labels={{ name: "Název", ico: "IČO", email: "E-mail" }}>
            <Field label="Název"><input name="name" defaultValue={s.agency.name} required className={inputClass} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="IČO"><input name="ico" defaultValue={s.agency.ico} inputMode="numeric" className={inputClass} /></Field>
              <Field label="E-mail"><input name="email" type="email" defaultValue={s.agency.email} className={inputClass} /></Field>
            </div>
            <Field label="Pojištění zprostředkovatele" hint="Pojišťovna a číslo smlouvy (zákon č. 39/2020 Sb.)."><input name="insurer" defaultValue={s.agency.insurer} className={inputClass} /></Field>
            <Field label="Živnostenské oprávnění" hint="Vázaná živnost – údaje se uvádějí i na webu."><input name="tradeLicense" defaultValue={s.agency.tradeLicense} className={inputClass} /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="demo" defaultChecked={s.agency.demo ?? true} /> ukázková kancelář</label>
          </ActionForm>
        </Panel>

        <Panel title="AML – prahy a uchování">
          <ActionForm action={saveAmlAction} submitLabel="Uložit" labels={{ thresholdEur: "Práh prodej", rentMonthlyEur: "Práh nájem", eurCzk: "Kurz", retentionYears: "Uchování" }}>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Práh u prodeje (€)"><input name="thresholdEur" defaultValue={s.aml.thresholdEur} inputMode="numeric" className={inputClass} /></Field>
              <Field label="Práh u nájmu (€ měsíčně)"><input name="rentMonthlyEur" defaultValue={s.aml.rentMonthlyEur} inputMode="numeric" className={inputClass} /></Field>
              <Field label="Kurz Kč za €"><input name="eurCzk" defaultValue={s.aml.eurCzk} inputMode="decimal" className={inputClass} /></Field>
              <Field label="Uchování (roky)" hint="Dnes 10, unijní pravidla mají zkrátit na 5."><input name="retentionYears" defaultValue={s.aml.retentionYears} inputMode="numeric" className={inputClass} /></Field>
            </div>
            <p className="text-xs text-muted">Výklad prahu u pronájmu se v pramenech liší – ověřte s právníkem.</p>
          </ActionForm>
        </Panel>

        <Panel title="Pracovní doba pro prohlídky">
          <ActionForm action={saveBookingAction} submitLabel="Uložit" labels={{ fromHour: "Od", toHour: "Do", days: "Dny", slotMinutes: "Délka", bufferMinutes: "Rezerva", horizonDays: "Dopředu" }}>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Od (hodina)"><input name="fromHour" type="number" min={0} max={23} defaultValue={s.booking.fromHour} className={inputClass} /></Field>
              <Field label="Do (hodina)"><input name="toHour" type="number" min={1} max={24} defaultValue={s.booking.toHour} className={inputClass} /></Field>
              <Field label="Dní dopředu"><input name="horizonDays" type="number" min={1} max={60} defaultValue={s.booking.horizonDays} className={inputClass} /></Field>
              <Field label="Délka (min)"><input name="slotMinutes" type="number" min={15} max={240} defaultValue={s.booking.slotMinutes} className={inputClass} /></Field>
              <Field label="Rezerva (min)"><input name="bufferMinutes" type="number" min={0} max={120} defaultValue={s.booking.bufferMinutes} className={inputClass} /></Field>
            </div>
            <fieldset className="flex flex-wrap gap-3 text-sm">
              <legend className="mb-1 text-sm font-medium">Dny</legend>
              {DAYS.map(([d, l]) => <label key={d} className="flex items-center gap-1.5"><input type="checkbox" name="days" value={d} defaultChecked={s.booking.days.includes(d)} /> {l}</label>)}
            </fieldset>
          </ActionForm>
        </Panel>

        <Panel title="Portály">
          <ul className="space-y-2">
            {s.portals.map((p) => (
              <li key={p.id}>
                {p.code === "own_web" ? <p className="text-sm">{p.name} <span className="text-xs text-muted">– vždy zapnutý</span></p>
                  : <QuickCheck checked={p.active} label={p.name} action={portalActiveAction.bind(null, p.id)} strike={false} />}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">Všechny portály jsou zatím ukázkové (mock). Ostré napojení Sreality vyžaduje přístupové údaje od Seznamu a váš souhlas.</p>
        </Panel>

        <Panel title="Šablony smluv – právní kontrola" className="xl:col-span-2">
          <Table head={["Šablona", "Verze", "Aktivní", "Zkontrolováno právníkem"]}>
            {s.templates.map((t) => (
              <tr key={t.id}>
                <td className="font-semibold">{t.name} <span className="text-xs text-muted">{t.code}</span></td>
                <td>v{t.version}</td>
                <td>{t.isActive ? "ano" : "ne"}</td>
                <td>
                  <QuickCheck checked={Boolean(t.legalReviewedAt)} label={t.legalReviewedAt ? `ano, ${formatDate(t.legalReviewedAt)}` : "ne – smlouvu mimo demo nejde odeslat"} action={templateReviewedAction.bind(null, t.id)} strike={false} />
                </td>
              </tr>
            ))}
          </Table>
          <p className="mt-2 text-xs text-muted">Zaškrtněte až po skutečné kontrole advokátem. Datum se zapíše do šablony i do auditu.</p>
        </Panel>

        <Panel title="Pobočky" className="xl:col-span-2">
          <div className="grid gap-4 lg:grid-cols-3">
            {[...s.branches, null].map((b) => (
              <div key={b?.id ?? "new"} className="rounded-2xl border border-line p-4">
                <p className="mb-2 text-sm font-semibold">{b ? b.name : "Nová pobočka"}</p>
                <ActionForm action={saveBranchAction.bind(null, b?.id ?? null)} submitLabel={b ? "Uložit" : "Přidat"} resetOnSuccess={!b} labels={{ name: "Název", city: "Město", email: "E-mail" }}>
                  <Field label="Název"><input name="name" defaultValue={b?.name} required className={inputClass} /></Field>
                  <Field label="Město"><input name="city" defaultValue={b?.city} required className={inputClass} /></Field>
                  <Field label="Adresa"><input name="address" defaultValue={b?.address ?? ""} className={inputClass} /></Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Telefon"><input name="phone" defaultValue={b?.phone ?? ""} className={inputClass} /></Field>
                    <Field label="E-mail"><input name="email" type="email" defaultValue={b?.email ?? ""} className={inputClass} /></Field>
                  </div>
                </ActionForm>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}
