// Convierte el Markdown del informe (ya con las tablas y el resumen de Git insertados) en un
// documento de Word editable. Lo llama build.mjs, que le pasa los diagramas Mermaid ya dibujados.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { marked } from 'marked';
import {
  AlignmentType, BorderStyle, Document, ExternalHyperlink, Footer, HeadingLevel, ImageRun,
  LevelFormat, Packer, PageNumber, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun,
  WidthType,
} from 'docx';

const FONT = 'Calibri';
const MONO = 'Consolas';
const ACCENT = 'C2410C';
const CONTENT_DXA = 9638; // A4 (11906) menos márgenes de 2 cm (1134 × 2)
const CONTENT_PX = 642; // el mismo ancho en píxeles a 96 ppp
const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const NO_BORDERS = { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER };
const GRID = { style: BorderStyle.SINGLE, size: 4, color: 'D6D3D1' };
const GRID_BORDERS = { top: GRID, bottom: GRID, left: GRID, right: GRID };

const decode = (s) =>
  s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const stripTags = (s) => decode(s.replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '')).trim();

/** Ancho y alto de un PNG, leídos de su cabecera. */
function pngSize(buf) {
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function image(buf, maxW, maxH, scale = 1) {
  const { width, height } = pngSize(buf);
  const w = width / scale;
  const h = height / scale;
  const k = Math.min(1, maxW / w, maxH / h);
  return new ImageRun({ type: 'png', data: buf, transformation: { width: Math.round(w * k), height: Math.round(h * k) } });
}

// ---------- texto en línea ----------

/** Aplana los tokens en línea a segmentos { text, bold, italics, code, link }. */
function flatten(tokens = [], style = {}) {
  const out = [];
  for (const t of tokens) {
    switch (t.type) {
      case 'strong': out.push(...flatten(t.tokens, { ...style, bold: true })); break;
      case 'em': out.push(...flatten(t.tokens, { ...style, italics: true })); break;
      case 'del': out.push(...flatten(t.tokens, { ...style, strike: true })); break;
      case 'codespan': out.push({ ...style, text: decode(t.text), code: true }); break;
      case 'link': out.push(...flatten(t.tokens, { ...style, link: t.href })); break;
      case 'br': out.push({ ...style, br: true }); break;
      case 'html':
        if (/<br\s*\/?>/.test(t.text)) out.push({ ...style, br: true });
        else if (stripTags(t.text)) out.push({ ...style, text: stripTags(t.text) });
        break;
      default:
        if (t.tokens) out.push(...flatten(t.tokens, style));
        else out.push({ ...style, text: decode(t.text ?? t.raw ?? '') });
    }
  }
  return out;
}

/** Marca en amarillo lo que va entre [PENDIENTE…] o [REVISAR KEVIN…], aunque cruce varios segmentos. */
function highlightPending(segments) {
  const out = [];
  let open = false;
  for (const seg of segments) {
    if (seg.br || !seg.text) { out.push(seg); continue; }
    let rest = seg.text;
    while (rest) {
      if (!open) {
        const m = /\[(PENDIENTE|REVISAR KEVIN)/.exec(rest);
        if (!m) { out.push({ ...seg, text: rest }); break; }
        if (m.index) out.push({ ...seg, text: rest.slice(0, m.index) });
        rest = rest.slice(m.index);
        open = true;
      }
      const end = rest.indexOf(']');
      if (end < 0) { out.push({ ...seg, text: rest, mark: true }); break; }
      out.push({ ...seg, text: rest.slice(0, end + 1), mark: true });
      rest = rest.slice(end + 1);
      open = false;
    }
  }
  return out;
}

function runs(tokens, base = {}) {
  return highlightPending(flatten(tokens)).map((s) => {
    if (s.br) return new TextRun({ break: 1 });
    const run = new TextRun({
      text: s.text,
      bold: s.bold || base.bold,
      italics: s.italics,
      strike: s.strike,
      font: s.code ? MONO : undefined,
      size: s.code ? (base.size ?? 21) - 2 : base.size,
      color: s.link ? '1D4ED8' : base.color,
      underline: s.link ? {} : undefined,
      highlight: s.mark ? 'yellow' : undefined,
      shading: s.code && !s.mark ? { type: ShadingType.CLEAR, fill: 'F5F5F4', color: 'auto' } : undefined,
    });
    return s.link ? new ExternalHyperlink({ link: s.link, children: [run] }) : run;
  });
}

// ---------- bloques ----------

function table(token) {
  const cols = token.header.length;
  // Ancho de cada columna según el texto más largo (con mínimo y máximo), ajustado al total.
  const lengths = Array.from({ length: cols }, (_, c) =>
    Math.max(stripTags(token.header[c].text).length, ...token.rows.map((r) => stripTags(r[c]?.text ?? '').length)));
  const weights = lengths.map((l) => Math.min(Math.max(l, 6), 60));
  const total = weights.reduce((a, b) => a + b, 0);
  const widths = weights.map((w) => Math.floor((w / total) * CONTENT_DXA));
  widths[cols - 1] += CONTENT_DXA - widths.reduce((a, b) => a + b, 0);

  const cell = (c, i, header) => new TableCell({
    width: { size: widths[i], type: WidthType.DXA },
    borders: GRID_BORDERS,
    shading: header ? { type: ShadingType.CLEAR, fill: 'F5F5F4', color: 'auto' } : undefined,
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
    children: [new Paragraph({ spacing: { after: 0 }, children: runs(c.tokens, { size: 18, bold: header }) })],
  });
  return new Table({
    width: { size: CONTENT_DXA, type: WidthType.DXA },
    columnWidths: widths,
    rows: [
      new TableRow({ tableHeader: true, cantSplit: true, children: token.header.map((c, i) => cell(c, i, true)) }),
      ...token.rows.map((r) => new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, i, false)) })),
    ],
  });
}

function figures(html, baseDir) {
  const figs = [...html.matchAll(/<figure>.*?<img src="([^"]+)"[^>]*>.*?<figcaption>(.*?)<\/figcaption><\/figure>/gs)]
    .map((m) => ({ buf: readFileSync(resolve(baseDir, m[1])), caption: stripTags(m[2]) }));
  const caption = (text) => new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { after: 200 },
    children: [new TextRun({ text, italics: true, size: 18, color: '57534E' })],
  });
  if (figs.length === 1) {
    return [
      new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 }, children: [image(figs[0].buf, CONTENT_PX, 560)] }),
      caption(figs[0].caption),
    ];
  }
  // Varias figuras lado a lado: tabla sin bordes.
  const w = Math.floor(CONTENT_DXA / figs.length);
  return [new Table({
    width: { size: w * figs.length, type: WidthType.DXA },
    columnWidths: figs.map(() => w),
    borders: { ...NO_BORDERS, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
    rows: [new TableRow({
      cantSplit: true,
      children: figs.map((f) => new TableCell({
        width: { size: w, type: WidthType.DXA }, borders: NO_BORDERS,
        children: [
          new Paragraph({ alignment: AlignmentType.CENTER, children: [image(f.buf, CONTENT_PX / figs.length - 16, 520)] }),
          caption(f.caption),
        ],
      })),
    })],
  })];
}

function cover(html) {
  const pick = (cls) => stripTags(new RegExp(`class="${cls}">(.*?)</`, 's').exec(html)?.[1] ?? '');
  const rows = [...html.matchAll(/^\| \*\*(.+?)\*\* \| (.+?) \|$/gm)].map((m) => [m[1], m[2]]);
  const center = (text, opts, spacing) =>
    new Paragraph({ alignment: AlignmentType.CENTER, spacing, children: [new TextRun({ text, ...opts })] });
  return [
    center(pick('institucion'), { bold: true, size: 28 }, { before: 1400, after: 60 }),
    center(pick('actividad'), { size: 24, color: '57534E' }, { after: 2200 }),
    center(pick('titulo'), { bold: true, size: 64, color: ACCENT }, { after: 120 }),
    center(pick('subtitulo'), { size: 24, color: '44403C' }, { after: 2200 }),
    new Table({
      width: { size: 7200, type: WidthType.DXA },
      columnWidths: [2600, 4600],
      alignment: AlignmentType.CENTER,
      rows: rows.map(([k, v]) => new TableRow({
        children: [
          new TableCell({ width: { size: 2600, type: WidthType.DXA }, borders: { ...NO_BORDERS, bottom: GRID },
            children: [new Paragraph({ spacing: { before: 80, after: 80 }, children: [new TextRun({ text: k, bold: true })] })] }),
          new TableCell({ width: { size: 4600, type: WidthType.DXA }, borders: { ...NO_BORDERS, bottom: GRID },
            children: [new Paragraph({ spacing: { before: 80, after: 80 }, children: runs(marked.lexer(v)[0]?.tokens ?? []) })] }),
        ],
      })),
    }),
  ];
}

function list(token, level, out, ctx) {
  const instance = token.ordered ? ++ctx.listInstance : 0;
  for (const item of token.items) {
    for (const t of item.tokens) {
      if (t.type === 'list') { list(t, level + 1, out, ctx); continue; }
      out.push(new Paragraph({
        numbering: token.ordered ? { reference: 'numeros', level, instance } : { reference: 'vinetas', level },
        spacing: { after: 60 },
        children: runs(t.tokens ?? [t]),
      }));
    }
  }
}

export async function buildDocx(markdown, { diagrams, baseDir }) {
  const coverMatch = /<div class="portada">([\s\S]*?)<\/div>/.exec(markdown);
  const body = markdown.replace(coverMatch[0], '');
  const ctx = { listInstance: 0, diagram: 0 };
  const children = [...cover(coverMatch[1])];

  for (const t of marked.lexer(body)) {
    switch (t.type) {
      case 'heading': {
        const level = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3][Math.min(t.depth, 4) - 1];
        children.push(new Paragraph({ heading: level, children: runs(t.tokens) }));
        break;
      }
      case 'paragraph':
        children.push(new Paragraph({ spacing: { after: 140 }, children: runs(t.tokens) }));
        break;
      case 'list': list(t, 0, children, ctx); break;
      case 'table': children.push(table(t), new Paragraph({ spacing: { after: 120 }, children: [] })); break;
      case 'code':
        if (t.lang === 'mermaid') {
          const buf = diagrams[ctx.diagram++];
          children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 200 }, children: [image(buf, CONTENT_PX, 600, 2)] }));
        } else {
          for (const line of t.text.split('\n')) {
            children.push(new Paragraph({
              spacing: { after: 0 }, shading: { type: ShadingType.CLEAR, fill: 'F5F5F4', color: 'auto' },
              children: [new TextRun({ text: line || ' ', font: MONO, size: 18 })],
            }));
          }
          children.push(new Paragraph({ children: [] }));
        }
        break;
      case 'html':
        if (/<figure>/.test(t.text)) children.push(...figures(t.text, baseDir));
        else if (stripTags(t.text)) {
          children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: stripTags(t.text), size: 17, color: '78716C' })] }));
        }
        break;
      case 'hr':
        children.push(new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'D6D3D1', space: 1 } }, children: [] }));
        break;
      case 'blockquote':
        for (const q of t.tokens) children.push(new Paragraph({ indent: { left: 567 }, children: runs(q.tokens ?? [q], { color: '57534E' }) }));
        break;
      case 'space': break;
      default:
        if (t.tokens) children.push(new Paragraph({ children: runs(t.tokens) }));
    }
  }
  if (ctx.diagram !== diagrams.length) throw new Error(`Se usaron ${ctx.diagram} de ${diagrams.length} diagramas`);

  const heading = (size, before, extra = {}) => ({
    run: { font: FONT, size, bold: true, color: '111111' },
    paragraph: { spacing: { before, after: 120 }, keepNext: true, keepLines: true, ...extra },
  });
  const bullets = (format, text) => [0, 1, 2].map((level) => ({
    level, format, text: typeof text === 'function' ? text(level) : text, alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 567 * (level + 1), hanging: 283 } } },
  }));

  const doc = new Document({
    creator: 'Kevin Alexander Sua Martinez',
    title: 'Informe ACA — StockPyme',
    styles: {
      default: {
        document: { run: { font: FONT, size: 21 }, paragraph: { spacing: { line: 276 } } },
        heading1: { ...heading(32, 0, { pageBreakBefore: true, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: ACCENT, space: 4 } } }) },
        heading2: heading(26, 280),
        heading3: heading(23, 200),
      },
    },
    numbering: {
      config: [
        { reference: 'vinetas', levels: bullets(LevelFormat.BULLET, (l) => ['•', '◦', '▪'][l]) },
        { reference: 'numeros', levels: bullets(LevelFormat.DECIMAL, (l) => `%${l + 1}.`) },
      ],
    },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1247, bottom: 1134, left: 1134, right: 1134 } } },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ size: 16, color: '666666', children: ['StockPyme · ACA Ingeniería Web · ', PageNumber.CURRENT, ' / ', PageNumber.TOTAL_PAGES] })],
          })],
        }),
      },
      children,
    }],
  });
  return Packer.toBuffer(doc);
}
