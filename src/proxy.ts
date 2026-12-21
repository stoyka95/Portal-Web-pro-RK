import { NextResponse, type NextRequest } from "next/server";
import { slugStates } from "@/server/public/gone-slugs";

/**
 * Detail nabídky: prodaná/pronajatá vrací 410 Gone s podobnými nabídkami, neznámá 404.
 * Stránky se streamují, proto se stavový kód určuje tady. Obsah si proxy vyrenderuje
 * z interní stránky (/skoncila/…, /nenalezeno) a vrátí ho s vlastním kódem –
 * samotný rewrite se stavem 410 by hosting (Vercel) nahradil vlastní chybovou stránkou.
 */
async function render(request: NextRequest, path: string, status: 404 | 410) {
  try {
    const res = await fetch(new URL(path, request.nextUrl.origin), {
      headers: { cookie: request.headers.get("cookie") ?? "", "x-rk-internal": "1" },
      cache: "no-store",
    });
    if (res.ok) {
      return new NextResponse(res.body, {
        status,
        headers: { "content-type": res.headers.get("content-type") ?? "text/html; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=300" },
      });
    }
  } catch {
    // spadne na rewrite níže
  }
  return NextResponse.rewrite(new URL(path, request.nextUrl.origin), { status });
}

export async function proxy(request: NextRequest) {
  const slug = decodeURIComponent(request.nextUrl.pathname.split("/")[2] ?? "");
  // Navigace na klientu (RSC) nechá stránku vyřešit stav sama.
  if (request.headers.get("rsc") === "1") return NextResponse.next();
  const state = (await slugStates()).get(slug);
  if (state === "gone") return render(request, `/skoncila/${encodeURIComponent(slug)}`, 410);
  if (!state) return render(request, "/nenalezeno", 404);
  return NextResponse.next();
}

export const config = { matcher: ["/nemovitost/:slug"] };
