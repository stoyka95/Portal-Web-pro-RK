import { getDb } from "@/server/db/client";
import { getCurrentUser } from "@/server/auth/session";
import { ForbiddenError, NotFoundError } from "@/server/auth/types";
import { exportContact } from "@/server/admin/gdpr";

/** Export osobních údajů kontaktu jako JSON ke stažení. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Nepřihlášeno", { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Nenalezeno", { status: 404 });
  try {
    const data = await exportContact(await getDb(), user, id);
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="kontakt-${id.slice(0, 8)}-export.json"`,
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof NotFoundError) return new Response("Nenalezeno", { status: 404 });
    if (e instanceof ForbiddenError) return new Response(e.message, { status: 403 });
    throw e;
  }
}
