import type { CSSProperties } from "react";

/** Nadpis, který se složí po slovech. Text zůstává v HTML celý, čte se normálně. */
export function Words({ text, delay = 0 }: { text: string; delay?: number }) {
  return text.split(" ").map((word, i) => (
    <span key={`${word}-${i}`}>
      {i > 0 ? " " : null}
      <span className="word" style={{ "--word-delay": `${delay + i * 70}ms` } as CSSProperties}>
        {word}
      </span>
    </span>
  ));
}
