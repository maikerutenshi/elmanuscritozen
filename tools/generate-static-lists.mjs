import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { buildStaticHomeHtml, buildStaticArchiveHtml } = require('../admin-seo.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const posts = JSON.parse(fs.readFileSync(path.join(root, 'posts/posts.json'), 'utf8'));

for (const [file, builder] of [
  ['index.html', buildStaticHomeHtml],
  ['archivo.html', buildStaticArchiveHtml],
]) {
  const filePath = path.join(root, file);
  const html = fs.readFileSync(filePath, 'utf8');
  fs.writeFileSync(filePath, builder(html, posts), 'utf8');
  console.log(file);
}
