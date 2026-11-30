import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { decodeHTMLAttribute } from 'entities';
import { docSources, documentUrl, snapshotFile } from '../src/data/docs.ts';

const root = resolve('dist');
assert.ok(existsSync(root), 'Run npm run build before verifying the output.');
const snapshot = JSON.parse(readFileSync(snapshotFile, 'utf8'));
const websitePaths = ['/', '/guides/', '/platform/mechanism/', '/platform/electronics/', '/platform/firmware/', '/research/publications/', '/about/team/'];
const contentPaths = websitePaths.concat(docSources.flatMap(({ section }) =>
  snapshot[section].documents.map(({ path }) => documentUrl(section, path))));
const expected = ['404.html', ...contentPaths.map(path => `${decodeURIComponent(path.slice(1))}index.html`)];
expected.forEach(file => assert.ok(existsSync(join(root, file)), `Missing page: ${file}`));

const files = [];
function walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (entry.name.endsWith('.html')) files.push(path);
  }
}
walk(root);
assert.equal(files.length, expected.length, 'Unexpected number of generated pages.');
const titles = new Set();
let references = 0;
for (const file of files) {
  const html = readFileSync(file, 'utf8');
  assert.match(html, /<html\b[^>]*\blang="zh-CN"/, `Missing language: ${file}`);
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  assert.ok(title, `Missing title: ${file}`);
  assert.ok(!titles.has(title), `Duplicate title: ${title}`);
  titles.add(title);
  assert.match(html, /name="description"/, `Missing description: ${file}`);
  for (const match of html.matchAll(/\b(?:href|src)="([^"]*)"/g)) {
    const value = decodeHTMLAttribute(match[1]);
    assert.ok(value && value !== '#', `Empty destination: ${file}`);
    assert.ok(!value.startsWith('javascript:'), `Invalid destination: ${file}`);
    if (/^(?:https?:|data:|mailto:|tel:|\/\/)/.test(value)) continue;
    const url = new URL(value, 'https://local.invalid/' + file.slice(root.length + 1).replaceAll('\\', '/'));
    let target = value.startsWith('#') ? file : value.startsWith('/') ? join(root, decodeURIComponent(url.pathname)) : resolve(dirname(file), value.split(/[?#]/)[0]);
    if (existsSync(target) && statSync(target).isDirectory()) target = join(target, 'index.html');
    assert.ok(existsSync(target), `Broken local link: ${value} in ${file}`);
    if (url.hash) {
      const targetHtml = readFileSync(target, 'utf8');
      const ids = [...targetHtml.matchAll(/\bid="([^"]+)"/g)].map(item => decodeHTMLAttribute(item[1]));
      assert.ok(ids.includes(decodeURIComponent(url.hash.slice(1))), `Missing anchor: ${value} in ${file}`);
    }
    references++;
  }
}
assert.ok(existsSync(join(root, 'assets/PICO.png')), 'Missing logo.');
assert.ok(existsSync(join(root, 'robots.txt')), 'Missing robots.txt.');
const sitemap = readFileSync(join(root, 'sitemap.xml'), 'utf8');
const sitemapPaths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => new URL(url).pathname);
assert.deepEqual(sitemapPaths.sort(), contentPaths.sort(), 'Sitemap must list every content page once.');
console.log(`Verified ${files.length} pages, ${references} local links/assets, ${sitemapPaths.length} sitemap entries, and the logo.`);
