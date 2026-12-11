// Inline the production assets so the existing Python static allowlist needs no changes.
import { readFile, writeFile } from 'node:fs/promises';
const built = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
let html = built;
for (const match of built.matchAll(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g)) {
  const js = await readFile(new URL('../dist/' + match[1].replace(/^\//, ''), import.meta.url), 'utf8');
  html = html.replace(match[0], () => `<script type="module">${js.replace(/<\/script/gi, '<\\/script')}</script>`);
}
for (const match of built.matchAll(/<link\b[^>]*href="([^"]+\.css)"[^>]*>/g)) {
  const css = await readFile(new URL('../dist/' + match[1].replace(/^\//, ''), import.meta.url), 'utf8');
  html = html.replace(match[0], () => `<style>${css}</style>`);
}
await writeFile(new URL('../index.html', import.meta.url), html);
console.log('Production frontend written to index.html. Backend and domain modules unchanged.');
