"use client";

import { useActionState } from "react";
import { contactAction } from "@/app/(web)/actions";
import { initialFormState } from "@/server/forms/schemas";
import { Consents, FormMessage, Honeypot, SubmitButton, SuccessCard, TextArea } from "./form-ui";
import { PersonFields } from "./person-fields";

export function ContactForm() {
  const [state, action] = useActionState(contactAction, initialFormState);
  if (state.status === "ok") return <SuccessCard state={state} />;
  return (
    <form action={action} className="relative space-y-4" noValidate>
      <Honeypot />
      <PersonFields state={state} />
      <TextArea label="S čím vám můžeme pomoct?" name="message" state={state} required rows={5} />
      <Consents state={state} />
      <FormMessage state={state} />
      <SubmitButton>Odeslat zprávu</SubmitButton>
    </form>
  );
}
