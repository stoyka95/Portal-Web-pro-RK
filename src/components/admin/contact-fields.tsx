import { Grid, Select, TextArea, TextInput } from "./editor-fields";
import { gdprBasisLabel } from "@/server/admin/contacts";
import { sourceLabel } from "@/server/admin/inquiries";

type C = {
  kind: string; firstName: string | null; lastName: string | null; companyName: string | null; companyIdNo: string | null;
  email: string | null; phone: string | null; city: string | null; address: string | null; source: string; gdprBasis: string; note: string | null;
};

export const CONTACT_LABELS: Record<string, string> = {
  kind: "Druh", firstName: "Jméno", lastName: "Příjmení", companyName: "Firma", companyIdNo: "IČO", email: "E-mail", phone: "Telefon",
  city: "Město", address: "Adresa", source: "Zdroj", gdprBasis: "Právní základ", note: "Poznámka", ownerUserId: "Vlastník",
};

export function ContactFields({ c, cols = 3 }: { c?: Partial<C>; cols?: 2 | 3 }) {
  return (
    <>
      <Grid cols={cols}>
        <Select name="kind" label="Druh" value={c?.kind ?? "person"} options={[["person", "Osoba"], ["company", "Firma"]]} empty={null} />
        <TextInput name="firstName" label="Jméno" value={c?.firstName} />
        <TextInput name="lastName" label="Příjmení" value={c?.lastName} />
        <TextInput name="companyName" label="Firma" value={c?.companyName} />
        <TextInput name="companyIdNo" label="IČO" value={c?.companyIdNo} inputMode="numeric" />
        <TextInput name="city" label="Město" value={c?.city} />
        <TextInput name="email" label="E-mail" type="email" value={c?.email} />
        <TextInput name="phone" label="Telefon" type="tel" value={c?.phone} placeholder="+420 …" />
        <TextInput name="address" label="Adresa (pro smlouvy)" value={c?.address} />
        <Select name="source" label="Zdroj" value={c?.source ?? "phone"} options={Object.entries(sourceLabel)} empty={null} />
        <Select name="gdprBasis" label="Právní základ zpracování" value={c?.gdprBasis ?? "legitimate_interest"} options={Object.entries(gdprBasisLabel)} empty={null} />
      </Grid>
      <TextArea name="note" label="Interní poznámka" value={c?.note} rows={3} hint="Nikdy se nezobrazí na webu ani v reportu pro majitele." />
    </>
  );
}
