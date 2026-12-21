import "server-only";
import { emailOutbox } from "@/server/db/generated/schema";
import type { AppDb } from "@/server/db/client";

/**
 * E-mail se jen zapíše do fronty `email_outbox`. Odesílání obstará pozdější worker
 * (Resend) a v DEMO_MODE nic neodchází vůbec.
 */
export async function queueEmail(db: AppDb, to: string, template: string, subject: string, body: string) {
  await db.insert(emailOutbox).values({ toEmail: to, template, subject, body });
}
