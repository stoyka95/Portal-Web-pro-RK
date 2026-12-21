import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/session";
import { createContactAction } from "../actions";
import { ActionForm } from "@/components/admin/action-form";
import { CONTACT_LABELS, ContactFields } from "@/components/admin/contact-fields";
import { PageHeader, Panel } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Nový kontakt" };

export default async function NewContactPage() {
  await requireUser();
  return (
    <>
      <p className="mb-2 text-sm"><Link href="/admin/kontakty" className="text-primary hover:underline">← Kontakty</Link></p>
      <PageHeader title="Nový kontakt">Uložte jen údaje, které pro zakázku opravdu potřebujete.</PageHeader>
      <Panel className="max-w-4xl">
        <ActionForm action={createContactAction} labels={CONTACT_LABELS} submitLabel="Uložit kontakt">
          <ContactFields />
        </ActionForm>
      </Panel>
    </>
  );
}
