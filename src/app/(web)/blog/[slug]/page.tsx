import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/web/button";
import { Card, Container } from "@/components/web/container";
import { JsonLd } from "@/components/web/json-ld";
import { Markdown } from "@/components/web/markdown";
import { PageHero } from "@/components/web/page-hero";
import { siteUrl } from "@/lib/env";
import { formatDate } from "@/lib/format";
import { allPosts, getPost } from "@/server/public/content";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await allPosts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getPost((await params).slug);
  if (!p) return {};
  return {
    title: p.title,
    description: p.excerpt ?? undefined,
    alternates: { canonical: `/blog/${p.slug}` },
    openGraph: { type: "article", title: p.title, images: p.cover ? [p.cover] : [] },
  };
}

export default async function Page({ params }: Props) {
  const p = await getPost((await params).slug);
  if (!p) notFound();
  return (
    <>
      <PageHero
        crumbs={[{ name: "Úvod", href: "/" }, { name: "Rádce", href: "/blog" }, { name: p.title }]}
        eyebrow="Rádce"
        title={p.title}
        intro={
          <p>
            <time dateTime={p.publishedAt}>{formatDate(p.publishedAt)}</time>
            {p.author ? ` · ${p.author}` : ""}
          </p>
        }
      />
      <Container className="mt-4 sm:mt-6">
        <Card as="article" className="mx-auto max-w-3xl overflow-hidden">
          {p.cover ? (
            <div className="relative aspect-[16/9] bg-sand">
              <Image src={p.cover} alt="" fill priority sizes="(min-width: 768px) 768px, 100vw" className="object-cover" />
            </div>
          ) : null}
          <div className="p-6 sm:p-10">
            {p.excerpt ? <p className="mb-6 text-lg text-muted">{p.excerpt}</p> : null}
            <Markdown source={p.body} />
            <ButtonLink href="/blog" variant="secondary" className="mt-10" arrow={false}>
              ← Všechny články
            </ButtonLink>
          </div>
        </Card>
      </Container>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: p.title,
          datePublished: p.publishedAt,
          author: p.author ? { "@type": "Person", name: p.author } : undefined,
          image: p.cover ? [`${siteUrl()}${p.cover}`] : undefined,
        }}
      />
    </>
  );
}
