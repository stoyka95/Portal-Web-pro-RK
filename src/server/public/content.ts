import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { and, asc, desc, eq, inArray, isNotNull, lte, sql } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { appUsers, branches, posts, settings, testimonials } from "@/server/db/generated/schema";

export const CONTENT_TAG = "content";

export type Agency = { name: string; ico: string; email: string; demo: boolean };
export type TeamMember = { name: string; position: string | null; avatar: string | null; phone: string | null; email: string };
export type PostSummary = { slug: string; title: string; excerpt: string | null; cover: string | null; publishedAt: string };
export type Testimonial = { author: string; body: string; isDemo: boolean };
export type Branch = { name: string; city: string; address: string | null; phone: string | null; email: string | null };

export async function getAgency(): Promise<Agency> {
  "use cache";
  cacheLife("days");
  cacheTag(CONTENT_TAG);
  const db = await getDb();
  const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, "agency"));
  const v = (row?.value ?? {}) as Partial<Agency>;
  return {
    name: v.name ?? "Realitní kancelář",
    ico: v.ico ?? "",
    email: v.email ?? "",
    demo: v.demo ?? true,
  };
}

export async function getBranches(): Promise<Branch[]> {
  "use cache";
  cacheLife("days");
  cacheTag(CONTENT_TAG);
  const db = await getDb();
  return db
    .select({ name: branches.name, city: branches.city, address: branches.address, phone: branches.phone, email: branches.email })
    .from(branches)
    .orderBy(asc(branches.name));
}

export async function getTeam(): Promise<TeamMember[]> {
  "use cache";
  cacheLife("days");
  cacheTag(CONTENT_TAG);
  const db = await getDb();
  const rows = await db
    .select({
      first: appUsers.firstName,
      last: appUsers.lastName,
      position: appUsers.position,
      avatar: appUsers.avatarPath,
      phone: appUsers.phone,
      email: appUsers.email,
    })
    .from(appUsers)
    .where(and(eq(appUsers.active, true), inArray(appUsers.role, ["broker", "admin"])))
    .orderBy(sql`${appUsers.role} = 'admin' desc`, asc(appUsers.lastName));
  return rows.map((r) => ({ name: `${r.first} ${r.last}`, position: r.position, avatar: r.avatar, phone: r.phone, email: r.email }));
}

export async function latestPosts(limit = 3): Promise<PostSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CONTENT_TAG);
  const db = await getDb();
  const rows = await db
    .select({ slug: posts.slug, title: posts.title, excerpt: posts.excerpt, cover: posts.coverPath, publishedAt: posts.publishedAt })
    .from(posts)
    .where(and(isNotNull(posts.publishedAt), lte(posts.publishedAt, sql`now()`)))
    .orderBy(desc(posts.publishedAt))
    .limit(limit);
  return rows.map((r) => ({ ...r, publishedAt: r.publishedAt ?? "" }));
}

export async function publishedTestimonials(): Promise<Testimonial[]> {
  "use cache";
  cacheLife("days");
  cacheTag(CONTENT_TAG);
  const db = await getDb();
  return db
    .select({ author: testimonials.author, body: testimonials.body, isDemo: testimonials.isDemo })
    .from(testimonials)
    .where(eq(testimonials.published, true));
}
