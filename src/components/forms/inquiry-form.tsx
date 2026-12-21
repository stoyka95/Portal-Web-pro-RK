"use client";

import { useActionState } from "react";
import { inquiryAction } from "@/app/(web)/actions";
import { initialFormState } from "@/server/forms/schemas";
import { Consents, FormMessage, Honeypot, SubmitButton, SuccessCard, TextArea } from "./form-ui";
import { PersonFields } from "./person-fields";

export function InquiryForm({ slug, title }: { slug: string; title: string }) {
  const [state, action] = useActionState(inquiryAction, initialFormState);
  if (state.status === "ok") return <SuccessCard state={state} />;
  return (
    <form action={action} className="relative space-y-4" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <Honeypot />
      <PersonFields state={state} />
      <TextArea
        label="Zpráva"
        name="message"
        state={state}
        required
        placeholder={`Dobrý den, mám zájem o nabídku „${title}“. Je ještě aktuální?`}
      />
      <Consents state={state} />
      <FormMessage state={state} />
      <SubmitButton className="w-full">Odeslat dotaz</SubmitButton>
    </form>
  );
}
