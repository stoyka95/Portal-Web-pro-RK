import { getStorage, safeKey } from "@/integrations/storage";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

/** Veřejné fotky nahrané v administraci (bucket media). Dokumenty tudy nikdy nejdou. */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  let key: string;
  try {
    key = safeKey(path.join("/"));
  } catch {
    return new Response("Nenalezeno", { status: 404 });
  }
  const ext = key.split(".").pop() ?? "";
  const type = TYPES[ext];
  if (!type) return new Response("Nenalezeno", { status: 404 });
  const data = await getStorage().get("media", key);
  if (!data) return new Response("Nenalezeno", { status: 404 });
  return new Response(new Blob([data as BlobPart], { type }), {
    headers: { "content-type": type, "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" },
  });
}
