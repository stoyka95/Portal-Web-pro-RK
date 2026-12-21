import { NextResponse, type NextRequest } from "next/server";
import { slugStates } from "@/server/public/gone-slugs";

/**
 * Detail nabídky: prodaná/pronajatá vrací 410 Gone (stránka nabídne podobné),
 * neznámá 404. Stránky se streamují, proto se stavový kód určuje už tady.
 */
export async function proxy(request: NextRequest) {
  const slug = decodeURIComponent(request.nextUrl.pathname.split("/")[2] ?? "");
  const state = (await slugStates()).get(slug);
  if (state === "gone") return NextResponse.rewrite(request.nextUrl, { status: 410 });
  if (!state) return NextResponse.rewrite(request.nextUrl, { status: 404 });
  return NextResponse.next();
}

export const config = { matcher: ["/nemovitost/:slug"] };
