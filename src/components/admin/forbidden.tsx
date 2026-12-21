import { LinkButton, Panel } from "./ui";

export function Forbidden({ message = "K této stránce nemáte oprávnění." }: { message?: string }) {
  return (
    <Panel title="Bez přístupu" className="max-w-xl">
      <p className="text-sm text-muted">{message}</p>
      <LinkButton href="/admin" variant="secondary" className="mt-3">Zpět na přehled</LinkButton>
    </Panel>
  );
}
