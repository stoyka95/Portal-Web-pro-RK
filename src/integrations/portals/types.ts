/** Data inzerátu pro export. Přesná adresa jde jen tam, kde ji portál vyžaduje – a v mocku nikam. */
export type ListingExport = {
  refCode: string;
  offerType: string;
  category: string;
  subtype: string | null;
  title: string;
  description: string;
  priceCzk: number | null;
  city: string;
  district: string | null;
  usableArea: number | null;
  plotArea: number | null;
  energyClass: string | null;
  photos: { url: string; width: number | null; height: number | null }[];
};

export type DailyStat = { day: string; views: number; detailViews: number; inquiries: number };
export type PortalInquiry = { externalId: string; listingExternalId: string; name: string; email: string | null; phone: string | null; message: string; at: string };

/** Chyba portálu s kódem a srozumitelnou zprávou pro makléře. */
export class PortalError extends Error {
  constructor(public readonly code: number, message: string) {
    super(`${code} – ${message}`);
  }
}

/** Rozhraní podle docs/05-integrace.md. */
export interface PortalProvider {
  readonly code: string;
  publish(listing: ListingExport): Promise<{ externalId: string; url?: string }>;
  update(externalId: string, listing: ListingExport): Promise<void>;
  withdraw(externalId: string): Promise<void>;
  fetchStats(externalId: string, from: string, to: string): Promise<DailyStat[]>;
  fetchInquiries(since: string): Promise<PortalInquiry[]>;
}
