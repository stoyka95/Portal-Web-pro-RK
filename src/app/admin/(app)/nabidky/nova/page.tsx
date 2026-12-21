import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/session";
import { createPropertyAction } from "../actions";
import { ActionForm } from "@/components/admin/action-form";
import { Grid, Select, TextInput } from "@/components/admin/editor-fields";
import { PageHeader, Panel } from "@/components/admin/ui";
import { categoryLabel, offerTypeLabel } from "@/lib/labels";

export const metadata: Metadata = { title: "Nová nabídka" };

export default async function NewPropertyPage() {
  const user = await requireUser();
  return (
    <>
      <p className="mb-2 text-sm"><Link href="/admin/nabidky" className="text-primary hover:underline">← Nabídky</Link></p>
      <PageHeader title="Nová nabídka">Založí se jako koncept. Zbytek doplníte v editoru, ukládá se průběžně.</PageHeader>
      <Panel className="max-w-2xl">
        {user.role === "assistant" ? (
          <p className="text-sm text-muted">Nabídky zakládá makléř nebo administrátor.</p>
        ) : (
          <ActionForm action={createPropertyAction} labels={{ title: "Název", city: "Město", offerType: "Typ", category: "Kategorie" }} submitLabel="Založit koncept" pendingLabel="Zakládám…">
            <TextInput name="title" label="Název" value="" placeholder="Prodej bytu 3+kk, 74 m², Brno – Žabovřesky" required maxLength={140} />
            <Grid cols={3}>
              <Select name="offerType" label="Typ nabídky" value="sale" options={Object.entries(offerTypeLabel)} empty={null} />
              <Select name="category" label="Kategorie" value="flat" options={Object.entries(categoryLabel)} empty={null} />
              <TextInput name="city" label="Město" value="" required />
            </Grid>
          </ActionForm>
        )}
      </Panel>
    </>
  );
}
