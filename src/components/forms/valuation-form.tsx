"use client";

import { useActionState } from "react";
import { valuationAction } from "@/app/(web)/actions";
import { initialFormState } from "@/server/forms/schemas";
import {
  Consents,
  FormMessage,
  Honeypot,
  SelectField,
  SubmitButton,
  SuccessCard,
  TextArea,
  TextField,
} from "./form-ui";
import { PersonFields } from "./person-fields";

export function ValuationForm() {
  const [state, action] = useActionState(valuationAction, initialFormState);
  if (state.status === "ok") return <SuccessCard state={state} />;
  return (
    <form action={action} className="relative space-y-4" noValidate>
      <Honeypot />
      <div className="@container">
        <div className="grid gap-4 @lg:grid-cols-2">
          <SelectField
            label="Typ nemovitosti"
            name="category"
            state={state}
            required
          >
            <option value="">Vyberte…</option>
            <option value="flat">Byt</option>
            <option value="house">Dům</option>
            <option value="land">Pozemek</option>
            <option value="commercial">Komerční prostor</option>
            <option value="other">Jiné</option>
          </SelectField>
          <TextField
            label="Obec / městská část"
            name="city"
            state={state}
            required
            placeholder="např. Brno – Žabovřesky"
          />
          <TextField
            label="Plocha v m² (nepovinné)"
            name="area"
            state={state}
            inputMode="numeric"
            className="@lg:col-span-2"
          />
        </div>
      </div>
      <PersonFields state={state} phoneRequired />
      <TextArea
        label="Cokoli dalšího (nepovinné)"
        name="message"
        state={state}
        rows={3}
        placeholder="Stav, rekonstrukce, kdy chcete prodávat…"
      />
      <Consents state={state} />
      <FormMessage state={state} />
      <SubmitButton>Chci odhad ceny</SubmitButton>
    </form>
  );
}
