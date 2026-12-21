import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/server/db/client";
import { runWatchdog } from "@/server/watchdog/run";

/** Cron: `Authorization: Bearer $CRON_SECRET`, `?frekvence=daily|weekly|instant`. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const f = req.nextUrl.searchParams.get("frekvence");
  const frequency = f === "weekly" || f === "instant" ? f : "daily";
  const queued = await runWatchdog(await getDb(), frequency);
  return NextResponse.json({ frequency, queued });
}
