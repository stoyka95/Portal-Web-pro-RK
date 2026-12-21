import { NextResponse, type NextRequest } from "next/server";
import { getPublicListing, listingsBySlugs } from "@/server/public/listings";

/** Nabídky pro oblíbené (`?slugs=a,b`) a porovnání (`&detail=1`, nejvýš 4). Jen veřejná data. */
export async function GET(req: NextRequest) {
  const slugs = (req.nextUrl.searchParams.get("slugs") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[a-z0-9-]{1,200}$/.test(s))
    .slice(0, 50);
  if (req.nextUrl.searchParams.get("detail") === "1") {
    const items = (await Promise.all(slugs.slice(0, 4).map((s) => getPublicListing(s)))).filter((x) => x !== null);
    return NextResponse.json({ items });
  }
  return NextResponse.json({ items: await listingsBySlugs(slugs) });
}
