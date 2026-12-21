import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/server/db/client";
import { queueTaskReminders } from "@/server/admin/tasks";

/** Cron: připomínky úkolů s termínem do 24 h. `Authorization: Bearer $CRON_SECRET`. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const queued = await queueTaskReminders(await getDb());
  return NextResponse.json({ queued });
}
