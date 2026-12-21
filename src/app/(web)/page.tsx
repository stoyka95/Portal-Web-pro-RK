import Image from "next/image";
import Link from "next/link";
import { ButtonLink } from "@/components/web/button";
import { Container, SectionHeading } from "@/components/web/container";
import { HeroSearch } from "@/components/web/hero-search";
import { PropertyGrid } from "@/components/web/property-card";
import { formatDate } from "@/lib/format";
import { getTeam, latestPosts, publishedTestimonials } from "@/server/public/content";
import { countPublicListings, featuredListings, newestListings, publicCities } from "@/server/public/listings";

const HERO = "/photos/dum/photo-1600596542815-ffad4c1539a9.jpg";

const SELL_STEPS = [
  { title: "Odhad ceny", body: "Do dvou pracovních dnů pošleme odhad podložený prodeji v okolí." },
  { title: "Příprava a focení", body: "Zajistíme fotky, půdorys, PENB a výpis z katastru." },
  { title: "Prohlídky a vyjednávání", body: "Prohlídky vedeme my, vy dostáváte přehled zájmu každý týden." },
  { title: "Smlouvy a předání", body: "Rezervace, kupní smlouva, úschova i předání klíčů pod jednou střechou." },
];

export default async function HomePage() {
  const [featured, newest, cities, counts, team, testimonials, posts] = await Promise.all([
    featuredListings(6),
    newestListings(6),
    publicCities(),
    countPublicListings(),
    getTeam(),
    publishedTestimonials(),
    latestPosts(3),
  ]);
  const newestOnly = newest.filter((n) => !featured.some((f) => f.slug === n.slug)).slice(0, 3);

  return (
    <>
      <section className="relative isolate overflow-hidden">
        <Image src={HERO} alt="" fill priority sizes="100vw" className="-z-10 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-ink/70 via-ink/45 to-bg" aria-hidden="true" />
        <Container className="pb-16 pt-20 sm:pb-24 sm:pt-28">
          <div className="max-w-2xl text-surface">
            <p className="mb-3 text-sm font-semibold uppercase tracking-wider">Realitní kancelář · Praha a Brno</p>
            <h1 className="text-4xl leading-tight sm:text-6xl">Domov, který sedí. Prodej, který dává smysl.</h1>
            <p className="mt-5 max-w-xl text-lg opacity-95">
              {counts.sale} nabídek k prodeji a {counts.rent} k pronájmu. Každou nemovitost jsme viděli na vlastní oči.
            </p>
          </div>
          <div className="mt-10 max-w-4xl">
            <HeroSearch cities={cities} />
          </div>
        </Container>
      </section>

      {featured.length ? (
        <section aria-labelledby="vybrane" className="py-16 sm:py-20">
          <Container>
            <SectionHeading
              id="vybrane"
              eyebrow="Vybíráme"
              title="Nabídky, které stojí za prohlídku"
              action={<ButtonLink href="/prodej" variant="ghost">Všechny nabídky →</ButtonLink>}
            />
            <PropertyGrid items={featured} />
          </Container>
        </section>
      ) : null}

      {newestOnly.length ? (
        <section aria-labelledby="nove" className="bg-surface py-16 sm:py-20">
          <Container>
            <SectionHeading id="nove" eyebrow="Čerstvě přidané" title="Nové v nabídce" />
            <PropertyGrid items={newestOnly} />
          </Container>
        </section>
      ) : null}

      <section aria-labelledby="prodat" className="py-16 sm:py-24">
        <Container className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-sm font-medium uppercase tracking-wider text-accent">Chci prodat</p>
            <h2 id="prodat" className="text-3xl sm:text-4xl">Prodáme vaši nemovitost bez zbytečných kroků</h2>
            <p className="mt-4 text-muted">
              Výhradní smlouva na nejvýš šest měsíců, provize předem jasná a každý týden přehled, kolik lidí nabídku vidělo a kdo přišel na prohlídku.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/prodat-nemovitost">Chci odhad ceny</ButtonLink>
              <ButtonLink href="/kontakt" variant="secondary">Zavolejte mi</ButtonLink>
            </div>
          </div>
          <ol className="grid gap-4 sm:grid-cols-2">
            {SELL_STEPS.map((s, i) => (
              <li key={s.title} className="rounded-lg border border-line bg-surface p-6">
                <p className="font-serif text-3xl text-accent" aria-hidden="true">
                  {i + 1}
                </p>
                <h3 className="mt-2 text-lg">{s.title}</h3>
                <p className="mt-1 text-sm text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section aria-labelledby="tym" className="bg-sand/50 py-16 sm:py-20">
        <Container>
          <SectionHeading id="tym" eyebrow="Lidé" title="Makléři, kteří znají svou čtvrť" action={<ButtonLink href="/makleri" variant="ghost">Celý tým →</ButtonLink>} />
          <ul className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-6">
            {team.slice(0, 6).map((m) => (
              <li key={m.email} className="text-center">
                {m.avatar ? (
                  <Image src={m.avatar} alt="" width={160} height={160} className="mx-auto aspect-square w-full max-w-36 rounded-full bg-surface object-cover" />
                ) : null}
                <p className="mt-3 font-semibold">{m.name}</p>
                <p className="text-sm text-muted">{m.position}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {testimonials.length ? (
        <section aria-labelledby="reference" className="py-16 sm:py-20">
          <Container>
            <SectionHeading id="reference" eyebrow="Reference" title="Co říkají klienti" />
            <ul className="grid gap-6 md:grid-cols-3">
              {testimonials.slice(0, 3).map((t) => (
                <li key={t.author}>
                  <figure className="h-full rounded-lg border border-line bg-surface p-6">
                    <blockquote className="font-serif text-xl leading-snug">„{t.body}“</blockquote>
                    <figcaption className="mt-4 text-sm text-muted">
                      {t.author}
                      {t.isDemo ? <span className="ml-2 rounded-sm bg-sand px-1.5 py-0.5 text-xs">ukázková reference</span> : null}
                    </figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      ) : null}

      {posts.length ? (
        <section aria-labelledby="clanky" className="bg-surface py-16 sm:py-20">
          <Container>
            <SectionHeading id="clanky" eyebrow="Rádce" title="Než začnete prodávat nebo kupovat" action={<ButtonLink href="/blog" variant="ghost">Všechny články →</ButtonLink>} />
            <ul className="grid gap-8 md:grid-cols-3">
              {posts.map((p) => (
                <li key={p.slug}>
                  <article>
                    {p.cover ? (
                      <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-sand">
                        <Image src={p.cover} alt="" fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover" />
                      </div>
                    ) : null}
                    <p className="mt-4 text-sm text-muted">
                      <time dateTime={p.publishedAt}>{formatDate(p.publishedAt)}</time>
                    </p>
                    <h3 className="mt-1 text-xl">
                      <Link href={`/blog/${p.slug}`} className="hover:text-primary hover:underline">
                        {p.title}
                      </Link>
                    </h3>
                    {p.excerpt ? <p className="mt-2 text-sm text-muted">{p.excerpt}</p> : null}
                  </article>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      ) : null}
    </>
  );
}
