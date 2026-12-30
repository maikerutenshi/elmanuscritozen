import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const posts = JSON.parse(fs.readFileSync(path.join(root, 'posts/posts.json'), 'utf8'));
const expected = new Set(posts.map((post) => `/entrada/${post.id}/`));
let failed = false;

for (const file of ['index.html', 'archivo.html']) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const hrefs = [...html.matchAll(/href="(\/entrada\/[^"]+\/)"/g)].map((match) => match[1]);
  const unique = new Set(hrefs);
  const missing = [...expected].filter((href) => !unique.has(href));
  const extra = [...unique].filter((href) => !expected.has(href));
  const brokenTargets = hrefs.filter(
    (href) => !fs.existsSync(path.join(root, href, 'index.html'))
  );

  console.log(`${file}: ${hrefs.length} enlaces, ${unique.size} entradas únicas`);
  if (hrefs.length !== posts.length || missing.length || extra.length || brokenTargets.length) {
    failed = true;
    if (missing.length) console.error(`  Faltan: ${missing.join(', ')}`);
    if (extra.length) console.error(`  Sobran: ${extra.join(', ')}`);
    if (brokenTargets.length) console.error(`  Destinos inexistentes: ${brokenTargets.join(', ')}`);
  }
  if (html.includes('entrada.html?slug=')) {
    failed = true;
    console.error('  Contiene enlaces antiguos entrada.html?slug=');
  }
}

if (failed) process.exit(1);
console.log('Enlaces estáticos correctos.');
