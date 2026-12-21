"use client";

import { Container } from "@/components/web/container";

export default function WebError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Container className="py-24 text-center">
      <h1 className="text-4xl">Něco se nepovedlo</h1>
      <p className="mx-auto mt-3 max-w-prose text-muted">Stránku se nepodařilo načíst. Zkuste to prosím znovu.</p>
      <button type="button" onClick={reset} className="mt-8 cursor-pointer rounded-full bg-primary px-5 py-3 text-sm font-semibold text-on-primary hover:bg-primary-hover">
        Zkusit znovu
      </button>
    </Container>
  );
}
