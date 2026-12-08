import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { docSources, firmwareReleaseDocs, isSourceDocument, platformDocsDirectory, requiredSoftwareDocs, snapshotFile } from '../src/data/docs.ts';
import { encodePath } from '../src/software/paths.ts';

const args = process.argv.slice(2);
if (args.length && (args.length !== 2 || args[0] !== '--git-dir')) {
  throw new Error('Usage: npm run docs:sync -- [--git-dir <pico-packages .git directory>]');
}

async function download(url) {
  const token = process.env.PICO_DOCS_GITHUB_TOKEN;
  const headers = token && new URL(url).hostname === 'api.github.com'
    ? { Authorization: `Bearer ${token}` }
    : undefined;
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(25_000) });
  if (!response.ok) throw new Error(`Failed to fetch ${url} (HTTP ${response.status}).`);
  return response;
}

async function readRemote({ repository, branch, section }) {
  const api = `https://api.github.com/repos/${repository}`;
  const { commit } = await (await download(`${api}/branches/${branch}`)).json();
  const revision = commit.sha;
  let treeSha = commit.commit.tree.sha;
  let prefix = '';
  if (section !== 'software') {
    const { tree, truncated } = await (await download(`${api}/git/trees/${treeSha}`)).json();
    if (truncated) throw new Error(`GitHub returned an incomplete root tree for ${repository}@${revision}.`);
    const directory = tree.find(entry => entry.path === platformDocsDirectory && entry.type === 'tree');
    if (!directory) return { revision, documents: [] };
    treeSha = directory.sha;
    prefix = `${platformDocsDirectory}/`;
  }
  const { tree, truncated } = await (await download(`${api}/git/trees/${treeSha}?recursive=1`)).json();
  if (truncated) throw new Error(`GitHub returned an incomplete file tree for ${repository}@${revision}.`);

  const paths = tree.filter(entry => entry.type === 'blob' && entry.mode.startsWith('100'))
    .map(entry => prefix + entry.path).filter(path => isSourceDocument(section, path));
  return { revision, documents: await Promise.all(paths.map(async path => ({
    path,
    markdown: await (await download(
      `https://raw.githubusercontent.com/${repository}/${revision}/${encodePath(path)}`,
    )).text(),
  }))) };
}

function readLocal(gitDir, section) {
  const git = (...args) => execFileSync('git', [`--git-dir=${resolve(gitDir)}`, ...args], {
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  });
  const revision = git('rev-parse', 'HEAD').trim();
  const paths = git('ls-tree', '-r', '-z', revision).split('\0')
    .filter(entry => entry.startsWith('100'))
    .map(entry => entry.slice(entry.indexOf('\t') + 1))
    .filter(path => isSourceDocument(section, path));
  return { revision, documents: paths.map(path => ({ path, markdown: git('show', `${revision}:${path}`) })) };
}

const releasePageRequests = firmwareReleaseDocs.paths.map(async path => ({
  path,
  revision: firmwareReleaseDocs.revision,
  markdown: await (await download(
    `https://raw.githubusercontent.com/${firmwareReleaseDocs.repository}/${firmwareReleaseDocs.revision}/${encodePath(path)}`,
  )).text(),
}));

const [sources, releasePages] = await Promise.all([Promise.all(docSources.map(async source => {
  const gitDir = args.length && (source.section === 'software'
    ? resolve(args[1])
    : resolve(args[1], '..', '..', source.repository.split('/')[1], '.git'));
  const snapshot = gitDir && (source.section === 'software' || existsSync(gitDir))
    ? readLocal(gitDir, source.section)
    : await readRemote(source);
  console.log(`Imported ${snapshot.documents.length} documents from ${source.repository}@${snapshot.revision}.`);
  return [source.section, snapshot];
})), Promise.all(releasePageRequests)]);
const snapshot = Object.fromEntries(sources);
const releasePaths = new Set(releasePages.map(page => page.path));
snapshot.firmware.documents = [
  ...snapshot.firmware.documents.filter(document => !releasePaths.has(document.path)),
  ...releasePages,
];
for (const path of requiredSoftwareDocs) {
  if (!snapshot.software.documents.some(document => document.path === path)) {
    throw new Error(`The source commit ${snapshot.software.revision} is missing ${path}.`);
  }
}
const output = resolve(snapshotFile);
const temporary = `${output}.${randomUUID()}.tmp`;
await mkdir(dirname(output), { recursive: true });
try {
  await writeFile(temporary, JSON.stringify(snapshot));
  await rename(temporary, output);
} finally {
  await rm(temporary, { force: true });
}
