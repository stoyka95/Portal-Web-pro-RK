import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/server/db/client";
import { unsubscribeSavedSearch } from "@/server/watchdog/service";

/** One-click odhlášení (RFC 8058, hlavička List-Unsubscribe-Post) – POST z poštovního klienta. */
export async function POST(req: NextRequest) {
  const res = await unsubscribeSavedSearch(await getDb(), req.nextUrl.searchParams.get("t"));
  return new NextResponse(null, { status: res === "ok" ? 200 : 400 });
}
