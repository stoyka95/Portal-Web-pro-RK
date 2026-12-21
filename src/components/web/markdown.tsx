import type { ReactNode } from "react";

/**
 * Malý převod Markdownu (nadpisy ##/###, odstavce, odrážky, číslované seznamy, **tučně**)
 * přímo na React prvky – bez HTML z databáze, takže nehrozí XSS.
 */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part));
}

export function Markdown({ source }: { source: string }) {
  const blocks = source.replace(/\r\n/g, "\n").split(/\n{2,}/);
  return (
    <div className="space-y-5 leading-relaxed">
      {blocks.map((b, i) => {
        const t = b.trim();
        if (!t) return null;
        if (t.startsWith("### ")) return <h3 key={i} className="pt-2 text-xl">{inline(t.slice(4))}</h3>;
        if (t.startsWith("## ")) return <h2 key={i} className="pt-4 text-2xl">{inline(t.slice(3))}</h2>;
        const lines = t.split("\n");
        if (lines.every((l) => /^[-*] /.test(l)))
          return (
            <ul key={i} className="list-disc space-y-1 pl-6 marker:text-accent-strong">
              {lines.map((l, j) => <li key={j}>{inline(l.slice(2))}</li>)}
            </ul>
          );
        if (lines.every((l) => /^\d+\. /.test(l)))
          return (
            <ol key={i} className="list-decimal space-y-1 pl-6 marker:text-accent-strong">
              {lines.map((l, j) => <li key={j}>{inline(l.replace(/^\d+\. /, ""))}</li>)}
            </ol>
          );
        return <p key={i}>{inline(lines.join(" "))}</p>;
      })}
    </div>
  );
}
