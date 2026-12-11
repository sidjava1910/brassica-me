// GitHub Pages preview only: the site is served from /<repo>/, not /.
// Astro already prefixes its own bundles (via `base`); this rewrites the
// hand-written root paths (/svg/, /dn/, …) in the built files and marks the
// preview noindex. Usage: node scripts/pages-base.mjs /<repo>
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const base = (process.argv[2] || '').replace(/\/$/, '');
if (!base) throw new Error('usage: node scripts/pages-base.mjs /<repo>');
// every folder in public/, so a new asset folder is never missed
const dirs = (await readdir('public', { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name);
const asset = new RegExp(`(["'\`(\\s,])/(${dirs.join('|')})/`, 'g');

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (/\.(html|css|js)$/.test(e.name)) yield p;
  }
}

let files = 0;
for await (const f of walk('dist')) {
  const src = await readFile(f, 'utf8');
  let out = src.replace(asset, `$1${base}/$2/`);
  if (f.endsWith('.html')) {
    out = out
      .replace(/href="\/"/g, `href="${base}/"`)
      .replace('<head>', '<head><meta name="robots" content="noindex, nofollow">');
  }
  if (out !== src) { await writeFile(f, out); files++; }
}
console.log(`pages-base: rewrote ${files} files for ${base}`);
