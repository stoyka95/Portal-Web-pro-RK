"use client";

import type { FormState } from "@/server/forms/schemas";
import { TextField } from "./form-ui";

export function PersonFields({
  state,
  phoneRequired = false,
}: {
  state: FormState;
  phoneRequired?: boolean;
}) {
  return (
    <div className="@container">
      <div className="grid gap-4 @md:grid-cols-2">
        <TextField
          label="Jméno a příjmení"
          name="name"
          state={state}
          autoComplete="name"
          required
          className="@md:col-span-2"
        />
        <TextField
          label="E-mail"
          name="email"
          type="email"
          state={state}
          autoComplete="email"
          required
        />
        <TextField
          label={phoneRequired ? "Telefon" : "Telefon (nepovinné)"}
          name="phone"
          type="tel"
          state={state}
          autoComplete="tel"
          required={phoneRequired}
        />
      </div>
    </div>
  );
}
