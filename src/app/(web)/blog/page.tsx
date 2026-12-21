import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/motion/reveal";
import { Container } from "@/components/web/container";
import { PageHero } from "@/components/web/page-hero";
import { formatDate } from "@/lib/format";
import { allPosts } from "@/server/public/content";

export const metadata: Metadata = {
  title: "Rádce – články o prodeji a koupi",
  description: "Praktické rady k prodeji, koupi a pronájmu nemovitosti: příprava bytu, prohlídky, smlouvy, ceny.",
  alternates: { canonical: "/blog" },
};

export default async function Page() {
  const posts = await allPosts();
  return (
    <>
      <PageHero crumbs={[{ name: "Úvod", href: "/" }, { name: "Rádce" }]} eyebrow="Rádce" title="Než začnete prodávat nebo kupovat" intro="Krátké a praktické články z naší každodenní práce." />
      <Container className="mt-4 sm:mt-6">
        <ul className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
          {posts.map((p, i) => (
            <Reveal as="li" key={p.slug} index={i}>
              <article className="card card-hover photo-zoom h-full p-2.5">
                {p.cover ? (
                  <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-sand">
                    <Image src={p.cover} alt="" fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />
                  </div>
                ) : null}
                <div className="p-4">
                  <p className="text-xs text-muted">
                    <time dateTime={p.publishedAt}>{formatDate(p.publishedAt)}</time>
                  </p>
                  <h2 className="mt-1 text-xl">
                    <Link href={`/blog/${p.slug}`} className="hover:text-primary hover:underline">
                      {p.title}
                    </Link>
                  </h2>
                  {p.excerpt ? <p className="mt-2 text-sm text-muted">{p.excerpt}</p> : null}
                </div>
              </article>
            </Reveal>
          ))}
        </ul>
      </Container>
    </>
  );
}
