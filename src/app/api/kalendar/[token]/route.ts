import { getDb } from "@/server/db/client";
import { feedIcs } from "@/server/admin/calendar";

/** Soukromý iCal odběr kalendáře makléře. Token se dá kdykoli vyměnit. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ics = await feedIcs(await getDb(), token.replace(/\.ics$/, ""));
  if (!ics) return new Response("Neplatný odkaz.", { status: 404 });
  return new Response(ics, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex",
    },
  });
}
