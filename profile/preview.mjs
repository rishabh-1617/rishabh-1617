// Validates every card and builds preview.html (self-contained, light and dark side by side in one file).
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { XMLValidator } from 'fast-xml-parser';

const root = new URL('../', import.meta.url);
const dir = new URL('cards/', import.meta.url);
const files = (await readdir(dir)).filter(f => f.endsWith('.svg'));
for (const f of files) {
  const result = XMLValidator.validate(await readFile(new URL(f, dir), 'utf8'));
  if (result !== true) throw new Error(`${f}: ${result.err.msg}`);
}
const readme = await readFile(new URL('README.md', root), 'utf8');
const uri = async p => `data:image/svg+xml;base64,${(await readFile(new URL(p, root))).toString('base64')}`;
let sections = '';
for (const theme of ['light', 'dark']) {
  let html = readme.replace(/<source[^>]*>/g, '').replace(/-light\.svg/g, `-${theme}.svg`).replace(/<\/?picture>/g, '');
  for (const [, path] of [...html.matchAll(/src="([^"]+\.svg)"/g)]) html = html.replace(path, await uri(path));
  sections += `<section style="background:${theme === 'light' ? '#fff' : '#0d1117'}"><div>${html}</div></section>`;
}
await writeFile(new URL('preview.html', root), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Profile preview</title><style>body{margin:0}section{padding:32px 16px}div{max-width:846px;margin:auto}p{margin:0 0 16px}img{max-width:100%;vertical-align:top}</style>${sections}`);
console.log(`${files.length} SVGs valid. preview.html written.`);
