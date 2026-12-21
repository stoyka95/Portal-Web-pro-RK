import type { PublicListingSummary } from "@/server/public/types";

const styles = {
  new: "bg-primary text-on-primary",
  reserved: "bg-accent-strong text-on-accent",
  discount: "bg-surface text-accent-strong ring-1 ring-accent",
} as const;

/** Štítky nabídky – vždy text, barva jen doplňuje. */
export function ListingBadges({ listing }: { listing: Pick<PublicListingSummary, "isNew" | "isDiscounted" | "status"> }) {
  const items: { key: keyof typeof styles; label: string }[] = [];
  if (listing.status === "reserved") items.push({ key: "reserved", label: "Rezervováno" });
  if (listing.isNew && listing.status !== "reserved") items.push({ key: "new", label: "Novinka" });
  if (listing.isDiscounted) items.push({ key: "discount", label: "Zlevněno" });
  if (!items.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Štítky">
      {items.map((b) => (
        <li key={b.key} className={`rounded-full px-2.5 py-1 text-xs font-semibold glass-edge ${styles[b.key]}`}>
          {b.label}
        </li>
      ))}
    </ul>
  );
}

const energyBg: Record<string, string> = {
  A: "bg-energy-a",
  B: "bg-energy-b",
  C: "bg-energy-c",
  D: "bg-energy-d",
  E: "bg-energy-e",
  F: "bg-energy-f",
  G: "bg-energy-g",
};

/** Energetická třída A–G: písmeno + barva + slovní popis. */
export function EnergyLabel({ energyClass, note }: { energyClass: string | null; note?: string | null }) {
  if (!energyClass) return <p className="text-muted">Energetická třída: neuvedena</p>;
  const letter = energyClass.trim().toUpperCase();
  const dark = letter === "C" || letter === "D";
  return (
    <div className="flex items-center gap-3">
      <span
        className={`inline-flex h-10 min-w-14 items-center justify-center rounded-xl px-3 font-serif text-xl font-semibold ${energyBg[letter] ?? "bg-energy-g"} ${dark ? "text-ink" : "text-on-primary"}`}
        aria-hidden="true"
      >
        {letter}
      </span>
      <div className="text-sm">
        <p className="font-medium">Energetická třída {letter}</p>
        <p className="text-muted">{note ?? (letter === "G" ? "Průkaz PENB nebyl dodán, uvádí se třída G." : "Podle průkazu energetické náročnosti budovy.")}</p>
      </div>
    </div>
  );
}
