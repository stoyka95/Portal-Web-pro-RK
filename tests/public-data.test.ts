import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  featuredListings,
  getGoneListing,
  getPublicListing,
  listPublicListings,
  newestListings,
  similarListings,
} from "@/server/public/listings";

type SeedProperty = {
  id: string;
  slug: string;
  status: string;
  street: string | null;
  house_no: string | null;
  lat: number | null;
  lng: number | null;
  owner_contact_id: string | null;
};
const seed: SeedProperty[] = JSON.parse(readFileSync("seed/data/properties.json", "utf8"));
const FORBIDDEN_KEYS = ["street", "house_no", "houseNo", "lat", "lng", "owner_contact_id", "ownerContactId", "note", "id"];

/** Prohledá celý objekt: zakázané klíče ani hodnoty se nesmí objevit nikde. */
function assertNoPrivateData(value: unknown) {
  const json = JSON.stringify(value);
  for (const key of FORBIDDEN_KEYS) expect(json).not.toMatch(new RegExp(`"${key}":`));
  for (const p of seed) {
    if (p.owner_contact_id) expect(json).not.toContain(p.owner_contact_id);
    if (p.lat != null) expect(json).not.toContain(String(p.lat));
    if (p.lng != null) expect(json).not.toContain(String(p.lng));
    if (p.street && p.house_no) expect(json).not.toContain(`${p.street} ${p.house_no}`);
  }
}

describe("veřejná data nabídek", () => {
  it("výpis prodeje i pronájmu neobsahuje neveřejné údaje", async () => {
    for (const offerType of ["sale", "rent"] as const) {
      const page = await listPublicListings({ offerType, perPage: 200 });
      expect(page.items.length).toBeGreaterThan(0);
      assertNoPrivateData(page);
    }
  });

  it("detail každé zveřejněné nabídky neobsahuje neveřejné údaje", async () => {
    const published = seed.filter((p) => p.status === "published" || p.status === "reserved");
    expect(published.length).toBeGreaterThan(0);
    for (const p of published) {
      const detail = await getPublicListing(p.slug);
      expect(detail, p.slug).not.toBeNull();
      assertNoPrivateData(detail);
    }
  });

  it("vybrané, nové a podobné nabídky neobsahují neveřejné údaje", async () => {
    const featured = await featuredListings(20);
    assertNoPrivateData(featured);
    assertNoPrivateData(await newestListings(20));
    assertNoPrivateData(await similarListings(featured[0], 10));
  });

  it("koncept, příprava ani prodaná nabídka se jako veřejná nevrátí", async () => {
    for (const p of seed.filter((x) => !["published", "reserved"].includes(x.status))) {
      expect(await getPublicListing(p.slug)).toBeNull();
    }
  });

  it("prodaná nabídka je dostupná jen jako skončená, bez neveřejných údajů", async () => {
    const sold = seed.find((p) => p.status === "sold");
    expect(sold).toBeDefined();
    const gone = await getGoneListing(sold!.slug);
    expect(gone?.status).toBe("sold");
    assertNoPrivateData(gone);
  });
});
