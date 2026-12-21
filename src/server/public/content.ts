import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { and, asc, desc, eq, inArray, isNotNull, lte, sql } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { appUsers, branches, faqs, posts, settings, testimonials } from "@/server/db/generated/schema";
import { slugify } from "@/lib/slug";

export const CONTENT_TAG = "content";

export type Agency = { name: string; ico: string; email: string; demo: boolean };
export type TeamMember = {
  slug: string;
  name: string;
  position: string | null;
  bio: string | null;
  avatar: string | null;
  phone: string | null;
  email: string;
  branch: string | null;
};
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

type TeamRow = TeamMember & { id: string };

async function teamRows(): Promise<TeamRow[]> {
  const db = await getDb();
  const rows = await db
    .select({
      id: appUsers.id,
      first: appUsers.firstName,
      last: appUsers.lastName,
      position: appUsers.position,
      bio: appUsers.bio,
      avatar: appUsers.avatarPath,
      phone: appUsers.phone,
      email: appUsers.email,
      branch: branches.name,
    })
    .from(appUsers)
    .leftJoin(branches, eq(branches.id, appUsers.branchId))
    .where(and(eq(appUsers.active, true), inArray(appUsers.role, ["broker", "admin"])))
    .orderBy(sql`${appUsers.role} = 'admin' desc`, asc(appUsers.lastName));
  return rows.map((r) => ({
    id: r.id,
    slug: slugify(`${r.first} ${r.last}`),
    name: `${r.first} ${r.last}`,
    position: r.position,
    bio: r.bio,
    avatar: r.avatar,
    phone: r.phone,
    email: r.email,
    branch: r.branch,
  }));
}

export async function getTeam(): Promise<TeamMember[]> {
  "use cache";
  cacheLife("days");
  cacheTag(CONTENT_TAG);
  return (await teamRows()).map(({ id: _id, ...m }) => m);
}

/** Makléř podle slugu; id je jen pro dotazy na serveru, na stránku se nevypisuje. */
export async function getBroker(slug: string): Promise<TeamRow | null> {
  "use cache";
  cacheLife("days");
  cacheTag(CONTENT_TAG);
  return (await teamRows()).find((m) => m.slug === slug) ?? null;
}

export type Post = PostSummary & { body: string; author: string | null };

export async function allPosts(): Promise<PostSummary[]> {
  return latestPosts(100);
}

export async function getPost(slug: string): Promise<Post | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CONTENT_TAG);
  const db = await getDb();
  const [r] = await db
    .select({
      slug: posts.slug,
      title: posts.title,
      excerpt: posts.excerpt,
      cover: posts.coverPath,
      publishedAt: posts.publishedAt,
      body: posts.body,
      first: appUsers.firstName,
      last: appUsers.lastName,
    })
    .from(posts)
    .leftJoin(appUsers, eq(appUsers.id, posts.authorId))
    .where(and(eq(posts.slug, slug), isNotNull(posts.publishedAt), lte(posts.publishedAt, sql`now()`)))
    .limit(1);
  if (!r) return null;
  return {
    slug: r.slug,
    title: r.title,
    excerpt: r.excerpt,
    cover: r.cover,
    publishedAt: r.publishedAt ?? "",
    body: r.body,
    author: r.first ? `${r.first} ${r.last ?? ""}`.trim() : null,
  };
}

export type Faq = { question: string; answer: string };

export async function getFaqs(): Promise<Faq[]> {
  "use cache";
  cacheLife("days");
  cacheTag(CONTENT_TAG);
  const db = await getDb();
  return db.select({ question: faqs.question, answer: faqs.answer }).from(faqs).orderBy(asc(faqs.position));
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
