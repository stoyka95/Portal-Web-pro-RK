import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";

const FONT_DIR = path.join(process.cwd(), "assets", "fonts");
let fonts: Promise<{ regular: Uint8Array; bold: Uint8Array; serif: Uint8Array }> | null = null;
const loadFonts = () =>
  (fonts ??= Promise.all([
    readFile(path.join(FONT_DIR, "DMSans-Regular.ttf")),
    readFile(path.join(FONT_DIR, "DMSans-Bold.ttf")),
    readFile(path.join(FONT_DIR, "LibreBaskerville-Regular.ttf")),
  ]).then(([regular, bold, serif]) => ({ regular, bold, serif })));

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 56;
const INK = rgb(0.11, 0.13, 0.12);
const MUTED = rgb(0.42, 0.44, 0.42);
const MISSING = rgb(0.6, 0.17, 0.05);

type Run = { text: string; bold: boolean; missing: boolean };

/** `**tučně**` a chybějící pole `⟦…⟧` jako samostatné úseky. */
function runs(line: string): Run[] {
  const out: Run[] = [];
  const parts = line.split(/(\*\*[^*]+\*\*|⟦[^⟧]*⟧)/g).filter(Boolean);
  for (const p of parts) {
    if (p.startsWith("**")) out.push({ text: p.slice(2, -2), bold: true, missing: false });
    else if (p.startsWith("⟦")) out.push({ text: p, bold: true, missing: true });
    else out.push({ text: p, bold: false, missing: false });
  }
  return out;
}

/**
 * Jednoduchý převod Markdownu (nadpisy, odstavce, odrážky, citace, tučné písmo) do PDF A4.
 * Stačí pro šablony smluv; nic z obsahu se nespouští ani nenačítá zvenku.
 */
export async function markdownToPdf(markdown: string, meta: { title: string; footer: string; watermark?: string }): Promise<Uint8Array> {
  const f = await loadFonts();
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const regular = await doc.embedFont(f.regular, { subset: true });
  const bold = await doc.embedFont(f.bold, { subset: true });
  const serif = await doc.embedFont(f.serif, { subset: true });
  doc.setTitle(meta.title);
  doc.setProducer("Dvorek & Klíč Reality – administrace");
  doc.setCreationDate(new Date());

  let page: PDFPage = doc.addPage(A4);
  let y = A4[1] - MARGIN;
  const width = A4[0] - 2 * MARGIN;
  const newPage = () => {
    page = doc.addPage(A4);
    y = A4[1] - MARGIN;
  };
  const ensure = (h: number) => {
    if (y - h < MARGIN + 24) newPage();
  };

  const paragraph = (line: string, opts: { size: number; indent?: number; color?: typeof INK; font?: PDFFont; gap?: number }) => {
    const size = opts.size;
    const lh = size * 1.45;
    const indent = opts.indent ?? 0;
    const words: { w: string; font: PDFFont; color: typeof INK }[] = [];
    for (const r of runs(line)) {
      const font = opts.font ?? (r.bold ? bold : regular);
      const color = r.missing ? MISSING : (opts.color ?? INK);
      for (const w of r.text.split(/(\s+)/)) if (w) words.push({ w, font, color });
    }
    let x = MARGIN + indent;
    ensure(lh);
    for (const t of words) {
      const isSpace = /^\s+$/.test(t.w);
      const tw = t.font.widthOfTextAtSize(isSpace ? " " : t.w, size);
      if (!isSpace && x + tw > MARGIN + width && x > MARGIN + indent) {
        y -= lh;
        ensure(lh);
        x = MARGIN + indent;
      }
      if (isSpace) {
        if (x > MARGIN + indent) x += tw;
        continue;
      }
      page.drawText(t.w, { x, y: y - size, size, font: t.font, color: t.color });
      x += tw;
    }
    y -= lh + (opts.gap ?? 4);
  };

  for (const raw of markdown.replace(/\r/g, "").split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      y -= 6;
      continue;
    }
    if (line.startsWith("# ")) {
      paragraph(line.slice(2), { size: 17, font: serif, gap: 10 });
    } else if (line.startsWith("## ")) {
      y -= 6;
      paragraph(line.slice(3), { size: 11.5, font: bold, gap: 4 });
    } else if (line.startsWith("> ")) {
      paragraph(line.slice(2), { size: 9.5, color: MUTED, indent: 10, gap: 6 });
    } else if (/^[-*] /.test(line)) {
      ensure(14);
      page.drawText("•", { x: MARGIN + 4, y: y - 10, size: 10, font: regular, color: INK });
      paragraph(line.slice(2), { size: 10, indent: 16 });
    } else {
      paragraph(line, { size: 10 });
    }
  }

  const pages = doc.getPages();
  pages.forEach((p, i) => {
    p.drawText(`${meta.footer} · strana ${i + 1}/${pages.length}`, { x: MARGIN, y: 28, size: 8, font: regular, color: MUTED });
    if (meta.watermark) {
      p.drawText(meta.watermark, { x: A4[0] - MARGIN - regular.widthOfTextAtSize(meta.watermark, 8), y: A4[1] - 32, size: 8, font: bold, color: MISSING });
    }
  });
  return doc.save();
}
