import "server-only";
import { createHash } from "node:crypto";
import { type DailyStat, type ListingExport, PortalError, type PortalProvider } from "./types";

/** Deterministické „náhodné“ číslo z textu – stejné vstupy, stejné statistiky. */
const seeded = (s: string) => parseInt(createHash("sha256").update(s).digest("hex").slice(0, 8), 16) / 0xffffffff;

/** Kontroly, které skutečné portály dělají (zjednodušeně). Mock umí i selhat. */
function validate(l: ListingExport) {
  if (l.photos.length < 3) throw new PortalError(412, "inzerát potřebuje aspoň 3 fotografie");
  if (l.photos.some((p) => p.width !== null && p.height !== null && (p.width < 480 || p.height < 360))) throw new PortalError(412, "fotografie je příliš malá (min. 480 × 360 px)");
  if (l.description.trim().length < 120) throw new PortalError(455, "neplatný text inzerátu (krátký popis)");
  if (l.priceCzk === null) throw new PortalError(422, "chybí cena");
  if (l.category !== "land" && l.category !== "other" && !l.energyClass) throw new PortalError(422, "chybí energetická třída");
}

/** Mock portálu: nic nikam neodesílá, jen ověří data a vrátí smyšlené id a odkaz. */
export function mockPortal(code: string): PortalProvider {
  return {
    code,
    async publish(listing) {
      validate(listing);
      const externalId = `${code}-${listing.refCode.toLowerCase()}`;
      return { externalId, url: `https://${code}.portal.example/inzerat/${externalId}` };
    },
    async update(_externalId, listing) {
      validate(listing);
    },
    async withdraw() {
      /* nic */
    },
    async fetchStats(externalId, from, to) {
      const out: DailyStat[] = [];
      for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`); d = new Date(d.getTime() + 86_400_000)) {
        const day = d.toISOString().slice(0, 10);
        const r = seeded(`${externalId}:${day}`);
        const views = Math.round(20 + r * 120);
        out.push({ day, views, detailViews: Math.round(views * (0.15 + r * 0.2)), inquiries: r > 0.92 ? 1 : 0 });
      }
      return out;
    },
    async fetchInquiries() {
      return [];
    },
  };
}
