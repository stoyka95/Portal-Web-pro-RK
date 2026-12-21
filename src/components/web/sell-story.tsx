"use client";

import Image from "next/image";
import { useMotionValueEvent, useScroll } from "motion/react";
import { useRef, useState } from "react";

export type StoryStep = { title: string; body: string; photo: string };

/** Příběh prodeje: kroky se rozsvěcují podél čáry a fotka vedle se s nimi mění. */
export function SellStory({ steps }: { steps: StoryStep[] }) {
  const list = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: list, offset: ["start center", "end center"] });

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    list.current?.style.setProperty("--p", v.toFixed(4));
    setActive(Math.max(0, Math.min(steps.length - 1, Math.floor(v * steps.length))));
  });

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-20 xl:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
      <ol ref={list} className="story-line relative pl-10 sm:pl-14">
        {steps.map((s, i) => (
          <li key={s.title} data-active={i === active || undefined} data-done={i <= active || undefined} className="story-step">
            <span className="story-dot" aria-hidden="true" />
            <h3 className="text-2xl sm:text-4xl">{s.title}</h3>
            <p className="mt-3 max-w-md text-muted sm:text-lg">{s.body}</p>
            <div className="door-frame relative mt-6 aspect-[4/3] w-full overflow-hidden bg-sand lg:hidden">
              <Image src={s.photo} alt="" fill sizes="90vw" className="object-cover" />
            </div>
          </li>
        ))}
      </ol>
      <div className="max-lg:hidden" aria-hidden="true">
        <div className="door-frame sticky top-28 h-[min(38rem,calc(100svh-9rem))] overflow-hidden bg-sand">
          {steps.map((s, i) => (
            <div key={s.photo} className="story-photo" data-shown={i <= active || undefined}>
              <Image src={s.photo} alt="" fill sizes="30rem" className="object-cover" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
