import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/server/db/client";
import { getCurrentUser } from "@/server/auth/session";
import { globalSearch } from "@/server/admin/search";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const hits = await globalSearch(await getDb(), user, req.nextUrl.searchParams.get("q") ?? "");
  return NextResponse.json({ hits }, { headers: { "cache-control": "private, no-store" } });
}
