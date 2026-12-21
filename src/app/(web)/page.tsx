import Image from "next/image";
import Link from "next/link";
import { Marquee } from "@/components/motion/marquee";
import { Reveal } from "@/components/motion/reveal";
import { Words } from "@/components/motion/words";
import { CardCarousel } from "@/components/web/card-carousel";
import { CardDeck } from "@/components/web/card-deck";
import { DarkScene } from "@/components/web/dark-scene";
import { HeroDoor } from "@/components/web/hero-door";
import { SellStory } from "@/components/web/sell-story";
import { ShowcaseCard } from "@/components/web/showcase-card";
import { ButtonLink } from "@/components/web/button";
import {
  Card,
  Container,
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
  type TeamMember,
} from "@/server/public/content";
import {
  countByCategory,
  countPublicListings,
  featuredListings,
  newestListings,
  publicCities,
} from "@/server/public/listings";

const HERO = "/photos/obyvak/photo-1665249934445-1de680641f50.jpg";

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
    photo: "/photos/dum/photo-1781797221329-c3d083ab6d99.jpg",
  },
  {
    title: "Příprava a focení",
    body: "Zajistíme fotky, půdorys, PENB a výpis z katastru.",
    photo: "/photos/loznice/photo-1616486029423-aaa4789e8c9a.jpg",
  },
  {
    title: "Prohlídky a vyjednávání",
    body: "Prohlídky vedeme my, vy dostáváte přehled zájmu každý týden.",
    photo: "/photos/kuchyn/photo-1786053538161-501fbdd89629.jpg",
  },
  {
    title: "Smlouvy a předání",
    body: "Rezervace, kupní smlouva, úschova i předání klíčů pod jednou střechou.",
    photo: "/photos/obyvak/photo-1630699144867-37acec97df5a.jpg",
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
  const brokers = team.slice(0, 6);
  const stats = [
    { value: counts.sale, label: "k prodeji" },
    { value: counts.rent, label: "k pronájmu" },
    { value: cities.length, label: plural(cities.length, "lokalita", "lokality", "lokalit") },
  ];

  return (
    <div className="overflow-x-clip">
      <HeroDoor
        photo={HERO}
        intro={
          <Container className="pt-28 sm:pt-32 lg:pt-[max(9rem,20svh)]">
            <div className="px-2 lg:max-w-[min(54%,40rem)] lg:px-0">
              <h1 id="hero-nadpis" className="text-[2.5rem] leading-[1.08] sm:text-6xl xl:text-7xl">
                <Words text="Domov, který sedí. Prodej, který dává smysl." delay={200} />
              </h1>
              <p className="mt-5 max-w-md text-base opacity-85 sm:text-lg">Realitní kancelář pro Prahu, Brno a okolí.</p>
              <div className="door-search mt-7">
                <HeroSearch cities={cities} />
              </div>
            </div>
          </Container>
        }
        inside={
          <Container className="pb-10 sm:pb-16">
            <div className="grid items-end gap-8 px-2 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16 lg:px-0">
              <p className="max-w-2xl font-serif text-3xl leading-tight sm:text-5xl">Každou nemovitost v nabídce jsme viděli na vlastní oči.</p>
              <dl className="flex gap-8 sm:gap-12">
                {stats.map((s) => (
                  <div key={s.label} className="flex flex-col-reverse">
                    <dt className="mt-1 text-sm opacity-85">{s.label}</dt>
                    <dd className="font-serif text-4xl tabular-nums sm:text-5xl">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </Container>
        }
      />

      {featured.length ? (
        <section aria-labelledby="vybrane" className="pt-20 sm:pt-28">
          <CardCarousel
            label="Vybrané nabídky"
            heading={
              <div className="max-w-2xl">
                <h2 id="vybrane" className="text-4xl sm:text-5xl">
                  Nabídky, které stojí za prohlídku
                </h2>
                <Link href="/prodej" className="mt-4 inline-block font-semibold text-primary underline-offset-4 hover:underline">
                  Všechny nabídky k prodeji
                </Link>
              </div>
            }
          >
            {featured.map((l) => (
              <li key={l.slug}>
                <ShowcaseCard listing={l} />
              </li>
            ))}
          </CardCarousel>
        </section>
      ) : null}

      <Container className="mt-20 sm:mt-28">
        <section aria-labelledby="kategorie">
          <h2 id="kategorie" className="px-2 text-4xl sm:text-5xl lg:px-0">
            Co hledáte?
          </h2>
          <ul className="panels mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-4">
            {TILES.map((t) => (
              <li key={t.category}>
                <Link
                  href={`/prodej/${categorySlug[t.category]}`}
                  className="relative isolate flex h-full flex-col justify-end overflow-hidden rounded-card p-5 text-on-primary max-lg:aspect-[4/5] sm:p-7"
                >
                  <Image src={t.photo} alt="" fill sizes="(min-width: 1024px) 45vw, 50vw" className="-z-20 object-cover" />
                  <span className="absolute inset-0 -z-10 bg-gradient-to-t from-primary-deep/90 via-primary-deep/15 to-transparent" aria-hidden="true" />
                  <span className="font-serif text-2xl sm:text-3xl">{categoryPlural[t.category]}</span>
                  <span className="mt-1 whitespace-nowrap text-sm opacity-90">
                    {byCategory[t.category] ?? 0} {plural(byCategory[t.category] ?? 0, "nabídka", "nabídky", "nabídek")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </Container>

      {cities.length ? (
        <section aria-label="Lokality" className="py-16 sm:py-24">
          <Marquee label="Lokality" duration={80}>
            {cities.map((c) => (
              <Link
                key={c}
                href={`/prodej?mesto=${encodeURIComponent(c)}`}
                className="shrink-0 whitespace-nowrap px-3 font-serif text-4xl text-ink/35 transition-colors duration-300 hover:text-primary sm:text-6xl"
              >
                {c}
              </Link>
            ))}
          </Marquee>
        </section>
      ) : null}

      <Container>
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
      </Container>

      <Container className="mt-20 sm:mt-32">
        <section aria-labelledby="prodat" className="px-2 lg:px-0">
          <div className="mb-12 max-w-3xl sm:mb-20">
            <h2 id="prodat" className="text-4xl sm:text-5xl">
              Prodáme vaši nemovitost bez zbytečných kroků
            </h2>
            <p className="mt-5 max-w-xl text-muted sm:text-lg">
              Výhradní smlouva na nejvýš šest měsíců, provize předem jasná a každý týden přehled, kdo přišel na prohlídku.
            </p>
          </div>
          <SellStory steps={SELL_STEPS} />
          <div className="mt-12 flex flex-wrap gap-3 sm:mt-16">
            <ButtonLink href="/prodat-nemovitost">Chci odhad ceny</ButtonLink>
            <ButtonLink href="/kontakt" variant="secondary">
              Zavolejte mi
            </ButtonLink>
          </div>
        </section>
      </Container>

      <section aria-label="Lidé a reference" className="relative isolate mt-20 bg-primary-deep py-20 text-on-primary sm:mt-32 sm:py-28">
        <DarkScene />
        <Container>
          <div className="grid gap-20 px-2 lg:grid-cols-2 lg:gap-24 lg:px-0">
            <div>
              <h2 className="flex items-end text-4xl sm:text-5xl lg:min-h-[2.4em]">Makléři, kteří znají svou čtvrť</h2>
              <CardDeck
                light
                label="Makléři"
                className="mt-14 h-[24rem] max-w-md"
                cards={brokers.map((b) => (
                  <BrokerCard key={b.slug} broker={b} />
                ))}
              />
            </div>
            {testimonials.length ? (
              <div>
                <h2 className="flex items-end text-4xl sm:text-5xl lg:min-h-[2.4em]">Co říkají klienti</h2>
                <CardDeck
                  light
                  label="Reference klientů"
                  className="mt-14 h-[24rem] max-w-md"
                  cards={testimonials.map((t) => (
                    <figure key={t.author} className="flex h-full flex-col justify-between rounded-card border border-primary-deep/15 bg-surface p-7 text-ink shadow-[0_-6px_24px_-10px_rgb(10_36_25/0.35)] sm:p-9">
                      <blockquote className="font-serif text-2xl leading-snug sm:text-3xl">„{t.body}“</blockquote>
                      <figcaption className="mt-6 text-sm text-muted">
                        {t.author}
                        {t.isDemo ? <span className="ml-2 rounded-full bg-sand px-2 py-0.5 text-xs">ukázková reference</span> : null}
                      </figcaption>
                    </figure>
                  ))}
                />
              </div>
            ) : null}
          </div>
        </Container>
      </section>

      <Container className="mt-4 sm:mt-6">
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
    </div>
  );
}

function BrokerCard({ broker }: { broker: TeamMember }) {
  return (
    <article className="grid h-full grid-cols-[1.1fr_1fr] gap-4 rounded-card border border-primary-deep/15 bg-surface p-3 text-ink shadow-[0_-6px_24px_-10px_rgb(10_36_25/0.35)] sm:gap-6">
      <div className="relative overflow-hidden rounded-2xl bg-sand">
        {broker.avatar ? <Image src={broker.avatar} alt="" fill sizes="(min-width: 640px) 240px, 50vw" draggable={false} className="object-cover object-top" /> : null}
      </div>
      <div className="flex min-w-0 flex-col py-4 pr-2 sm:py-5 sm:pr-4">
        <h3 className="text-xl leading-tight sm:text-2xl">{broker.name}</h3>
        <p className="mt-1 text-sm text-muted">{broker.position}</p>
        {broker.bio ? <p className="mt-4 text-sm leading-relaxed">{broker.bio}</p> : null}
        <Link href={`/makleri/${broker.slug}`} className="mt-auto self-start pt-4 text-sm font-semibold text-primary underline-offset-4 hover:underline">
          Profil a nabídky
        </Link>
      </div>
    </article>
  );
}
