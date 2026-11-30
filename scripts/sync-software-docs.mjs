import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { branch, encodePath, isSoftwareDocument, projects, repository, snapshotFile } from '../src/software/paths.ts';

const args = process.argv.slice(2);
if (args.length && (args.length !== 2 || args[0] !== '--git-dir')) {
  throw new Error('Usage: npm run docs:sync -- [--git-dir <pico-packages .git directory>]');
}

const required = ['README.md', ...projects.map(project => `${project.directory}/README.md`)];

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(25_000) });
  if (!response.ok) throw new Error(`Failed to fetch ${url} (HTTP ${response.status}).`);
  return response;
}

async function readRemote() {
  const api = `https://api.github.com/repos/${repository}`;
  const { commit } = await (await download(`${api}/branches/${branch}`)).json();
  const revision = commit.sha;
  const { tree, truncated } = await (await download(
    `${api}/git/trees/${commit.commit.tree.sha}?recursive=1`,
  )).json();
  if (truncated) throw new Error(`GitHub returned an incomplete file tree for ${revision}.`);

  const paths = tree.filter(entry => entry.type === 'blob' &&
    entry.mode.startsWith('100') && isSoftwareDocument(entry.path)).map(entry => entry.path);
  return { revision, documents: await Promise.all(paths.map(async path => ({
    path,
    markdown: await (await download(
      `https://raw.githubusercontent.com/${repository}/${revision}/${encodePath(path)}`,
    )).text(),
  }))) };
}

function readLocal(gitDir) {
  const git = (...args) => execFileSync('git', [`--git-dir=${resolve(gitDir)}`, ...args], {
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  });
  const revision = git('rev-parse', 'HEAD').trim();
  const paths = git('ls-tree', '-r', '-z', revision).split('\0')
    .filter(entry => entry.startsWith('100'))
    .map(entry => entry.slice(entry.indexOf('\t') + 1))
    .filter(isSoftwareDocument);
  return { revision, documents: paths.map(path => ({ path, markdown: git('show', `${revision}:${path}`) })) };
}

const snapshot = args.length ? readLocal(args[1]) : await readRemote();
for (const path of required) {
  if (!snapshot.documents.some(document => document.path === path)) {
    throw new Error(`The source commit ${snapshot.revision} is missing ${path}.`);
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
console.log(`Imported ${snapshot.documents.length} documents from ${repository}@${snapshot.revision}.`);
