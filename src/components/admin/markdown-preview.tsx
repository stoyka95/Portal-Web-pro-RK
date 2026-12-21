import type { ReactNode } from "react";

/** `**tučně**` a ⟦chybí⟧ v řádku. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|⟦[^⟧]*⟧)/g).filter(Boolean).map((p, i) =>
    p.startsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong>
      : p.startsWith("⟦") ? <mark key={i} className="rounded bg-[#f8dcd3] px-1 font-semibold text-[#8a2c0d]">{p.slice(1, -1)}</mark>
        : p);
}

/** Náhled textu smlouvy (podmnožina Markdownu bez HTML – nic se nevkládá jako kód). */
export function MarkdownPreview({ source }: { source: string }) {
  const out: ReactNode[] = [];
  let list: ReactNode[] = [];
  const flush = () => {
    if (list.length) out.push(<ul key={`u${out.length}`} className="my-2 list-disc space-y-1 pl-5">{list}</ul>);
    list = [];
  };
  source.replace(/\r/g, "").split("\n").forEach((raw, i) => {
    const line = raw.trimEnd();
    if (/^[-*] /.test(line)) {
      list.push(<li key={i}>{inline(line.slice(2))}</li>);
      return;
    }
    flush();
    if (!line.trim()) return;
    if (line.startsWith("# ")) out.push(<h2 key={i} className="mb-3 font-serif text-xl text-ink">{inline(line.slice(2))}</h2>);
    else if (line.startsWith("## ")) out.push(<h3 key={i} className="mb-1 mt-4 font-semibold text-ink">{inline(line.slice(3))}</h3>);
    else if (line.startsWith("> ")) out.push(<p key={i} className="my-2 border-l-2 border-line pl-3 text-sm text-muted">{inline(line.slice(2))}</p>);
    else out.push(<p key={i} className="my-1.5">{inline(line)}</p>);
  });
  flush();
  return <div className="text-sm leading-relaxed text-ink">{out}</div>;
}
