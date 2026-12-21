import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/server/db/client";
import { freeSlots } from "@/server/booking/slots";
import { publicPropertyForForm } from "@/server/forms/submit";

/** Volné termíny prohlídky pro nabídku. Vrací jen časy, nic o makléřově kalendáři. */
export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("nabidka") ?? "";
  const db = await getDb();
  const p = slug ? await publicPropertyForForm(db, slug) : null;
  if (!p?.brokerId) return NextResponse.json({ slots: [] }, { status: p ? 200 : 404 });
  const slots = await freeSlots(db, p.brokerId);
  return NextResponse.json({ slots: slots.map((s) => s.start) }, { headers: { "Cache-Control": "no-store" } });
}
