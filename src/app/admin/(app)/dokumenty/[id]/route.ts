import { getDb } from "@/server/db/client";
import { getCurrentUser } from "@/server/auth/session";
import { openDocument } from "@/server/admin/documents";
import { ForbiddenError, NotFoundError } from "@/server/auth/types";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Přihlaste se.", { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Nenalezeno.", { status: 404 });
  try {
    const { doc, data, type } = await openDocument(await getDb(), user, id);
    const ascii = doc.name.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/"/g, "");
    return new Response(Buffer.from(data), {
      headers: {
        "content-type": type,
        "content-disposition": `inline; filename="${ascii || "dokument"}"; filename*=UTF-8''${encodeURIComponent(doc.name)}`,
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
        "x-robots-tag": "noindex",
      },
    });
  } catch (e) {
    if (e instanceof ForbiddenError) return new Response("Bez přístupu.", { status: 403 });
    if (e instanceof NotFoundError) return new Response("Nenalezeno.", { status: 404 });
    throw e;
  }
}
