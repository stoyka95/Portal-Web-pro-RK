import { getDb } from "@/server/db/client";
import { getCurrentUser } from "@/server/auth/session";
import { contractPdf } from "@/server/admin/contracts";
import { ForbiddenError, NotFoundError } from "@/server/auth/types";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Přihlaste se.", { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Nenalezeno.", { status: 404 });
  try {
    const { pdf, filename } = await contractPdf(await getDb(), user, id);
    return new Response(Buffer.from(pdf), {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `inline; filename="${filename}"`,
        "cache-control": "private, no-store",
        "x-robots-tag": "noindex",
      },
    });
  } catch (e) {
    if (e instanceof ForbiddenError) return new Response("Bez přístupu.", { status: 403 });
    if (e instanceof NotFoundError) return new Response("Nenalezeno.", { status: 404 });
    throw e;
  }
}
