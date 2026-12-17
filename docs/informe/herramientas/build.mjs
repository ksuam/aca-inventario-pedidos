// Genera docs/informe/INFORME.pdf, docs/informe/INFORME.docx (Word editable) y INFORME.html
// (vista previa) desde INFORME.md.
// - Tablas de pruebas: se copian de docs/pruebas/MATRIZ-PRUEBAS.md (una sola fuente).
// - Resumen de commits: sale de `git log` al momento de generar.
// - Diagramas Mermaid: se dibujan en el navegador antes de imprimir.
// Uso (desde esta carpeta): npm ci && npm run build
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { marked } from 'marked';
import { chromium } from 'playwright-core';
import { buildDocx } from './docx.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const informeDir = resolve(here, '..');
const root = resolve(informeDir, '../..');

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

function gitSummary() {
  const subjects = git('log', '--format=%s').split('\n');
  const dates = git('log', '--format=%ad', '--date=short').split('\n');
  const byType = {};
  for (const s of subjects) {
    const type = /^(\w+)(\(|:|!)/.exec(s)?.[1] ?? 'otro';
    byType[type] = (byType[type] ?? 0) + 1;
  }
  const typeRows = Object.entries(byType)
    .sort((a, b) => b[1] - a[1])
    .map(([t, n]) => `| \`${t}\` | ${n} |`)
    .join('\n');
  const recent = git('log', '-12', '--format=| `%h` | %ad | %s |', '--date=short');
  return [
    `**Evidencia de commits** (generada con \`git log\`): ${subjects.length} commits entre ${dates.at(-1)} y ${dates[0]}, todos del autor \`${git('log', '-1', '--format=%an')}\`, en formato Conventional Commits.`,
    '',
    '| Tipo | Commits |',
    '|---|---|',
    typeRows,
    '',
    'Últimos commits:',
    '',
    '| Commit | Fecha | Mensaje |',
    '|---|---|---|',
    recent,
  ].join('\n');
}

/** Devuelve la tabla Markdown que empieza en la línea de encabezado indicada. */
function tableAfter(markdown, headerStart) {
  const lines = markdown.split('\n');
  const start = lines.findIndex((l) => l.startsWith(headerStart));
  if (start < 0) throw new Error(`No se encontró la tabla "${headerStart}"`);
  const table = [];
  for (let i = start; i < lines.length && lines[i].startsWith('|'); i++) table.push(lines[i]);
  // Los enlaces relativos no sirven en el PDF: se deja solo el texto.
  return table.join('\n').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
}

const matriz = readFileSync(resolve(root, 'docs/pruebas/MATRIZ-PRUEBAS.md'), 'utf8');
const md = readFileSync(resolve(informeDir, 'INFORME.md'), 'utf8')
  .replace('{{GIT_RESUMEN}}', gitSummary())
  .replace('{{RESUMEN_PRUEBAS}}', tableAfter(matriz, '| Nivel |'))
  .replace('{{MATRIZ}}', tableAfter(matriz, '| Req. |'))
  .replace('{{FECHA_GENERACION}}', new Date().toLocaleDateString('es-CO', { dateStyle: 'long' }));

const renderer = new marked.Renderer();
const baseCode = renderer.code.bind(renderer);
renderer.code = (token) =>
  token.lang === 'mermaid'
    ? `<div class="mermaid">${token.text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>`
    : baseCode(token);
// Lo que falta o debe revisar Kevin queda resaltado en el PDF.
const body = marked
  .parse(md, { renderer })
  .replace(/\[(PENDIENTE|REVISAR KEVIN):[^\]]*\]/g, (m) => `<mark>${m}</mark>`);

const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>Informe ACA — StockPyme</title>
<style>${readFileSync(resolve(here, 'informe.css'), 'utf8')}</style></head>
<body>${body}</body></html>`;
const htmlPath = resolve(informeDir, 'INFORME.html');
writeFileSync(htmlPath, html);

const browser = await chromium.launch(process.env.CI ? {} : { channel: 'msedge' });
const page = await browser.newPage({ deviceScaleFactor: 2 }); // diagramas nítidos para Word
await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
await page.addScriptTag({ path: resolve(here, 'node_modules/mermaid/dist/mermaid.min.js') });
await page.evaluate(async () => {
  window.mermaid.initialize({ startOnLoad: false, theme: 'neutral', fontFamily: 'Segoe UI, Arial, sans-serif' });
  await window.mermaid.run({ querySelector: 'div.mermaid', suppressErrors: false });
}).catch((err) => {
  throw new Error(`Mermaid: ${err.message}`);
});
const failed = await page.locator('div.mermaid:not(:has(svg))').count();
if (failed) throw new Error(`${failed} diagrama(s) Mermaid no se dibujaron`);

// Los diagramas, ya dibujados, se guardan como imágenes para el documento de Word.
const diagrams = [];
for (const svg of await page.locator('div.mermaid > svg').all()) diagrams.push(await svg.screenshot({ type: 'png' }));
writeFileSync(resolve(informeDir, 'INFORME.docx'), await buildDocx(md, { diagrams, baseDir: informeDir }));
console.log('Generado: docs/informe/INFORME.docx');

await page.pdf({
  path: resolve(informeDir, 'INFORME.pdf'),
  format: 'A4',
  printBackground: true,
  margin: { top: '22mm', bottom: '20mm', left: '20mm', right: '20mm' },
  displayHeaderFooter: true,
  headerTemplate: '<div></div>',
  footerTemplate:
    '<div style="font-size:8px;width:100%;text-align:center;color:#666">StockPyme · ACA Ingeniería Web · <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
});
await browser.close();
console.log('Generado: docs/informe/INFORME.pdf');
