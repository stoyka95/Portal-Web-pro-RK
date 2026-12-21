import Image from "next/image";
import Link from "next/link";
import { Marquee } from "@/components/motion/marquee";
import { NumberTicker } from "@/components/motion/number-ticker";
import { Reveal } from "@/components/motion/reveal";
import { ButtonLink } from "@/components/web/button";
import {
  Card,
  Container,
  Eyebrow,
  SectionHeading,
} from "@/components/web/container";
import { HeroSearch } from "@/components/web/hero-search";
import { PropertyGrid } from "@/components/web/property-card";
import { formatDate, plural } from "@/lib/format";
import { categoryPlural, categorySlug, type Category } from "@/lib/labels";
import {
  getTeam,
  latestPosts,
  publishedTestimonials,
} from "@/server/public/content";
import {
  countByCategory,
  countPublicListings,
  featuredListings,
  newestListings,
  publicCities,
} from "@/server/public/listings";

const HERO = "/photos/dum/photo-1600596542815-ffad4c1539a9.jpg";

const TILES: { category: Category; photo: string }[] = [
  {
    category: "flat",
    photo: "/photos/obyvak/photo-1600493505873-cddd69453072.jpg",
  },
  {
    category: "house",
    photo: "/photos/dum/photo-1568605114967-8130f3a36994.jpg",
  },
  {
    category: "land",
    photo: "/photos/pozemek/photo-1551868130-6d1b5bbc73a9.jpg",
  },
  {
    category: "commercial",
    photo: "/photos/kancelar/photo-1497366754035-f200968a6e72.jpg",
  },
];

const SELL_STEPS = [
  {
    title: "Odhad ceny",
    body: "Do dvou pracovních dnů pošleme odhad podložený prodeji v okolí.",
  },
  {
    title: "Příprava a focení",
    body: "Zajistíme fotky, půdorys, PENB a výpis z katastru.",
  },
  {
    title: "Prohlídky a vyjednávání",
    body: "Prohlídky vedeme my, vy dostáváte přehled zájmu každý týden.",
  },
  {
    title: "Smlouvy a předání",
    body: "Rezervace, kupní smlouva, úschova i předání klíčů pod jednou střechou.",
  },
];

export default async function HomePage() {
  const [
    featured,
    newest,
    cities,
    counts,
    byCategory,
    team,
    testimonials,
    posts,
  ] = await Promise.all([
    featuredListings(6),
    newestListings(6),
    publicCities(),
    countPublicListings(),
    countByCategory(),
    getTeam(),
    publishedTestimonials(),
    latestPosts(3),
  ]);
  const newestOnly = newest
    .filter((n) => !featured.some((f) => f.slug === n.slug))
    .slice(0, 3);
  const brokers = team.filter((m) => m.position).length || team.length;

  return (
    <Container className="space-y-4 pt-4 sm:space-y-6 sm:pt-6">
      {/* Bento úvod */}
      <section
        aria-labelledby="hero-nadpis"
        className="grid gap-4 sm:gap-6 lg:grid-cols-12"
      >
        <div className="relative isolate flex min-h-[34rem] flex-col justify-end overflow-hidden rounded-card p-5 text-on-primary shadow-card sm:p-10 lg:col-span-8 lg:row-span-2 lg:min-h-[40rem]">
          <Image
            src={HERO}
            alt=""
            fill
            priority
            sizes="(min-width: 1024px) 66vw, 100vw"
            className="-z-30 object-cover"
          />
          <div
            className="absolute inset-0 -z-20 overflow-hidden mix-blend-soft-light"
            aria-hidden="true"
          >
            <div className="aurora opacity-90" />
          </div>
          <div
            className="absolute inset-0 -z-10 bg-gradient-to-t from-primary-deep/90 via-primary-deep/55 to-primary-deep/30"
            aria-hidden="true"
          />
          <Eyebrow light>Realitní kancelář · Praha a Brno</Eyebrow>
          <h1
            id="hero-nadpis"
            className="max-w-3xl text-4xl leading-[1.08] sm:text-6xl"
          >
            Domov, který sedí. Prodej, který dává smysl.
          </h1>
          <p className="mt-4 max-w-xl text-base opacity-95 sm:text-lg">
            Každou nemovitost v nabídce jsme viděli na vlastní oči.
          </p>
          <div className="mt-8">
            <HeroSearch cities={cities} />
          </div>
        </div>

        <Reveal index={1} className="lg:col-span-4">
          <Card
            tone="dark"
            className="relative h-full overflow-hidden p-7 sm:p-8"
          >
            <div className="aurora opacity-30" aria-hidden="true" />
            <div className="relative grid grid-cols-2 gap-6">
              <div>
                <p className="font-serif text-5xl">
                  <NumberTicker value={counts.sale} />
                </p>
                <p className="mt-1 text-sm opacity-80">
                  {plural(counts.sale, "nabídka", "nabídky", "nabídek")} k
                  prodeji
                </p>
              </div>
              <div>
                <p className="font-serif text-5xl">
                  <NumberTicker value={counts.rent} />
                </p>
                <p className="mt-1 text-sm opacity-80">k pronájmu</p>
              </div>
              <div>
                <p className="font-serif text-5xl">
                  <NumberTicker value={cities.length} />
                </p>
                <p className="mt-1 text-sm opacity-80">
                  {plural(cities.length, "lokalita", "lokality", "lokalit")}
                </p>
              </div>
              <div>
                <p className="font-serif text-5xl">
                  <NumberTicker value={brokers} />
                </p>
                <p className="mt-1 text-sm opacity-80">
                  {plural(brokers, "makléř", "makléři", "makléřů")} na telefonu
                </p>
              </div>
            </div>
          </Card>
        </Reveal>

        <Reveal index={2} className="lg:col-span-4">
          <Card
            tone="sage"
            className="flex h-full flex-col justify-between gap-6 p-7 sm:p-8"
          >
            <div>
              <Eyebrow>Chci prodat</Eyebrow>
              <h2 className="text-2xl sm:text-3xl">
                Kolik stojí vaše nemovitost?
              </h2>
              <p className="mt-2 text-sm text-muted">
                Odhad podložený skutečnými prodeji v okolí. Zdarma, do dvou
                pracovních dnů.
              </p>
            </div>
            <ButtonLink href="/prodat-nemovitost" className="self-start">
              Chci odhad ceny
            </ButtonLink>
          </Card>
        </Reveal>
      </section>

      {/* Kategorie */}
      <section
        aria-label="Kategorie nabídek"
        className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4"
      >
        {TILES.map((t, i) => (
          <Reveal key={t.category} index={i}>
            <Link
              href={`/prodej/${categorySlug[t.category]}`}
              className="photo-zoom group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-card p-5 text-on-primary shadow-card sm:aspect-[4/3]"
            >
              <Image
                src={t.photo}
                alt=""
                fill
                sizes="(min-width: 1024px) 25vw, 50vw"
                className="-z-20 object-cover"
              />
              <span
                className="absolute inset-0 -z-10 bg-gradient-to-t from-ink/80 via-ink/20 to-transparent"
                aria-hidden="true"
              />
              <span className="font-serif text-2xl">
                {categoryPlural[t.category]}
              </span>
              <span className="mt-1 flex items-center justify-between text-sm opacity-90">
                {byCategory[t.category] ?? 0}{" "}
                {plural(
                  byCategory[t.category] ?? 0,
                  "nabídka",
                  "nabídky",
                  "nabídek",
                )}
                <span
                  aria-hidden="true"
                  className="grid size-8 place-items-center rounded-full bg-surface/20 backdrop-blur"
                >
                  <svg
                    viewBox="0 0 20 20"
                    className="size-4 transition-transform duration-200 group-hover:translate-x-[3px]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path
                      d="M4 10h11M11 5.5 15.5 10 11 14.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              </span>
            </Link>
          </Reveal>
        ))}
      </section>

      {featured.length ? (
        <Card
          as="section"
          tone="sand"
          aria-labelledby="vybrane"
          className="p-4 sm:p-8"
        >
          <SectionHeading
            id="vybrane"
            eyebrow="Vybíráme"
            title="Nabídky, které stojí za prohlídku"
            action={
              <ButtonLink href="/prodej" variant="secondary">
                Všechny nabídky
              </ButtonLink>
            }
          />
          <PropertyGrid items={featured} priorityFirst={false} />
        </Card>
      ) : null}

      {cities.length ? (
        <Card as="section" aria-label="Lokality" className="py-5">
          <Marquee label="Lokality" duration={60}>
            {cities.map((c) => (
              <Link
                key={c}
                href={`/prodej?mesto=${encodeURIComponent(c)}`}
                className="flex shrink-0 items-center gap-3 whitespace-nowrap rounded-full bg-surface-muted px-5 py-2.5 font-serif text-lg ring-1 ring-line hover:text-primary hover:ring-primary"
              >
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-accent"
                />
                {c}
              </Link>
            ))}
          </Marquee>
        </Card>
      ) : null}

      {newestOnly.length ? (
        <Card
          as="section"
          tone="sage"
          aria-labelledby="nove"
          className="p-4 sm:p-8"
        >
          <SectionHeading
            id="nove"
            eyebrow="Čerstvě přidané"
            title="Nové v nabídce"
          />
          <PropertyGrid items={newestOnly} />
        </Card>
      ) : null}

      <section
        aria-labelledby="prodat"
        className="grid gap-4 sm:gap-6 lg:grid-cols-12"
      >
        <Reveal className="lg:col-span-5">
          <Card
            tone="dark"
            className="relative flex h-full flex-col justify-between overflow-hidden p-7 sm:p-10"
          >
            <div className="aurora opacity-40" aria-hidden="true" />
            <div className="relative">
              <Eyebrow light>Chci prodat</Eyebrow>
              <h2 id="prodat" className="text-3xl sm:text-4xl">
                Prodáme vaši nemovitost bez zbytečných kroků
              </h2>
              <p className="mt-4 opacity-85">
                Výhradní smlouva na nejvýš šest měsíců, provize předem jasná a
                každý týden přehled, kolik lidí nabídku vidělo a kdo přišel na
                prohlídku.
              </p>
            </div>
            <div className="relative mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/prodat-nemovitost" variant="accent">
                Chci odhad ceny
              </ButtonLink>
              <ButtonLink href="/kontakt" variant="light">
                Zavolejte mi
              </ButtonLink>
            </div>
          </Card>
        </Reveal>
        <ol className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:col-span-7">
          {SELL_STEPS.map((s, i) => (
            <Reveal
              as="li"
              key={s.title}
              index={i}
              className="card card-hover p-6 sm:p-7"
            >
              <p
                className="font-serif text-5xl text-accent-strong"
                aria-hidden="true"
              >
                0{i + 1}
              </p>
              <h3 className="mt-4 text-xl">{s.title}</h3>
              <p className="mt-2 text-sm text-muted">{s.body}</p>
            </Reveal>
          ))}
        </ol>
      </section>

      <Card as="section" aria-labelledby="tym" className="p-6 sm:p-10">
        <SectionHeading
          id="tym"
          eyebrow="Lidé"
          title="Makléři, kteří znají svou čtvrť"
          action={
            <ButtonLink href="/makleri" variant="secondary">
              Celý tým
            </ButtonLink>
          }
        />
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {team.slice(0, 6).map((m, i) => (
            <Reveal as="li" key={m.email} index={i}>
              <div className="rounded-3xl bg-surface-muted p-4 text-center ring-1 ring-line">
                {m.avatar ? (
                  <Image
                    src={m.avatar}
                    alt=""
                    width={160}
                    height={160}
                    className="mx-auto aspect-square w-full max-w-32 rounded-full bg-sand object-cover"
                  />
                ) : null}
                <p className="mt-3 font-semibold">{m.name}</p>
                <p className="text-xs text-muted">{m.position}</p>
              </div>
            </Reveal>
          ))}
        </ul>
      </Card>

      {testimonials.length ? (
        <Card
          as="section"
          tone="sand"
          aria-labelledby="reference"
          className="overflow-hidden py-8 sm:py-10"
        >
          <div className="px-6 sm:px-10">
            <SectionHeading
              id="reference"
              eyebrow="Reference"
              title="Co říkají klienti"
            />
          </div>
          <Marquee label="Reference klientů" duration={70}>
            {testimonials.map((t) => (
              <figure
                key={t.author}
                className="card flex w-80 shrink-0 flex-col justify-between p-6 sm:w-96"
              >
                <blockquote className="font-serif text-lg leading-snug">
                  „{t.body}“
                </blockquote>
                <figcaption className="mt-4 text-sm text-muted">
                  {t.author}
                  {t.isDemo ? (
                    <span className="ml-2 rounded-full bg-sand px-2 py-0.5 text-xs">
                      ukázková reference
                    </span>
                  ) : null}
                </figcaption>
              </figure>
            ))}
          </Marquee>
        </Card>
      ) : null}

      {posts.length ? (
        <Card as="section" aria-labelledby="clanky" className="p-6 sm:p-10">
          <SectionHeading
            id="clanky"
            eyebrow="Rádce"
            title="Než začnete prodávat nebo kupovat"
            action={
              <ButtonLink href="/blog" variant="secondary">
                Všechny články
              </ButtonLink>
            }
          />
          <ul className="grid gap-4 sm:gap-6 md:grid-cols-3">
            {posts.map((p, i) => (
              <Reveal as="li" key={p.slug} index={i}>
                <article className="photo-zoom card-hover h-full rounded-3xl bg-surface-muted p-2.5 ring-1 ring-line">
                  {p.cover ? (
                    <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-sand">
                      <Image
                        src={p.cover}
                        alt=""
                        fill
                        sizes="(min-width: 768px) 33vw, 100vw"
                        className="object-cover"
                      />
                    </div>
                  ) : null}
                  <div className="p-3">
                    <p className="text-xs text-muted">
                      <time dateTime={p.publishedAt}>
                        {formatDate(p.publishedAt)}
                      </time>
                    </p>
                    <h3 className="mt-1 text-xl">
                      <Link
                        href={`/blog/${p.slug}`}
                        className="hover:text-primary hover:underline"
                      >
                        {p.title}
                      </Link>
                    </h3>
                    {p.excerpt ? (
                      <p className="mt-2 text-sm text-muted">{p.excerpt}</p>
                    ) : null}
                  </div>
                </article>
              </Reveal>
            ))}
          </ul>
        </Card>
      ) : null}
    </Container>
  );
}
