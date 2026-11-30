import { readFile } from 'node:fs/promises';
import { posix } from 'node:path';
import type { Loader } from 'astro/loaders';
import { decodeHTMLAttribute, escapeAttribute } from 'entities';
import { ELEMENT_NODE, parse, renderSync, walkSync, type DocumentNode, type Node } from 'ultrahtml';
import sanitize from 'ultrahtml/transformers/sanitize';
import { encodePath, isSoftwareDocument, projects, repository, snapshotFile, softwareUrl, type SoftwareSnapshot } from './paths';

const sanitizeDocument = sanitize({
  dropElements: ['script', 'style', 'iframe', 'object', 'embed', 'link', 'meta', 'base', 'form', 'input', 'svg'],
});

function resolveReference(value: string, source: string, revision: string, routes: Map<string, string>, image: boolean) {
  const reference = value.trim();
  if (reference.startsWith('#') || /^[a-z][a-z\d+.-]*:/i.test(reference) || reference.startsWith('//')) {
    const protocol = URL.canParse(reference) ? new URL(reference).protocol : '';
    return ['', 'https:', 'http:', 'mailto:', 'tel:'].includes(protocol) ? reference : undefined;
  }
  const url = new URL(reference, `https://source.invalid/${encodePath(source)}`);
  const path = decodeURIComponent(url.pathname.slice(1));
  const page = routes.get(path) ?? routes.get(posix.join(path, 'README.md'));
  if (page && !image) return page + url.search + url.hash;
  if (!image && isSoftwareDocument(path)) {
    throw new Error(`${source} links to missing software document ${path}.`);
  }
  const root = image
    ? `https://raw.githubusercontent.com/${repository}/${revision}/`
    : `https://github.com/${repository}/${path.endsWith('/') || !path ? 'tree' : 'blob'}/${revision}/`;
  return root + url.pathname.slice(1) + url.search + url.hash;
}

export const softwareLoader: Loader = {
  name: 'pico-packages-markdown',
  async load({ config, store, logger, parseData, renderMarkdown }) {
    const file = new URL(snapshotFile, config.root);
    let raw: string;
    try {
      raw = await readFile(file, 'utf8');
    } catch (cause) {
      throw new Error('Run npm run docs:sync before building or starting the website.', { cause });
    }
    const { revision, documents }: SoftwareSnapshot = JSON.parse(raw);
    const routes = new Map(documents.map(({ path }) => [path, softwareUrl(path)]));
    if (new Set(routes.values()).size !== documents.length) {
      throw new Error('Two Markdown documents resolve to the same software URL.');
    }

    store.clear();
    for (const { path, markdown } of documents) {
      const result = await renderMarkdown(markdown);
      const headings = result.metadata?.headings ?? [];
      const firstTitle = headings.find(heading => heading.depth === 1);
      const project = projects.find(({ directory }) => path.startsWith(`${directory}/`));
      const title = firstTitle?.text ?? (path === `${project?.directory}/README.md`
        ? project?.title : posix.basename(path, '.md')) ?? '软件设计';
      const doc: DocumentNode & { children: Node[] } = parse(result.html);

      walkSync(doc, node => {
        if (node.type !== ELEMENT_NODE) return;
        const attrs = node.attributes;
        let marker: string | undefined;
        for (const key of Object.keys(attrs)) {
          if (/^(?:on|srcdoc$|xlink:href$|srcset$)/i.test(key)) delete attrs[key];
          if (key.toLowerCase() === '__astro_image_') marker = key;
        }
        if (node.name === 'img' && marker) {
          const { src, alt, title } = JSON.parse(decodeHTMLAttribute(attrs[marker]));
          delete attrs[marker];
          attrs.src = escapeAttribute(src);
          if (typeof alt === 'string') attrs.alt = escapeAttribute(alt);
          if (typeof title === 'string') attrs.title = escapeAttribute(title);
        }
        const attribute = node.name === 'a' ? 'href' : node.name === 'img' ? 'src' : undefined;
        if (attribute && attrs[attribute]) {
          const url = resolveReference(decodeHTMLAttribute(attrs[attribute]), path, revision, routes, node.name === 'img');
          if (url) attrs[attribute] = escapeAttribute(url);
          else delete attrs[attribute];
        }
      });
      sanitizeDocument(doc);

      let html = renderSync(doc);
      let indexAfter: string | undefined;
      if (path === 'README.md') {
        const titleIndex = doc.children.findIndex(node => node.type === ELEMENT_NODE && node.name === 'h1');
        if (titleIndex !== -1) doc.children.splice(titleIndex, 1);
        const index = doc.children.findIndex(node => node.type === ELEMENT_NODE && node.attributes.id === '文档关系树');
        if (index !== -1) {
          const tail = doc.children.splice(index);
          const list = tail.findIndex((node, position) => position > 0 && node.type === ELEMENT_NODE);
          const firstBlock = tail[list];
          if (firstBlock?.type === ELEMENT_NODE && firstBlock.name === 'ul') tail.splice(list, 1);
          indexAfter = tail.slice(1).map(renderSync).join('');
        }
        html = renderSync(doc);
      }

      const data = await parseData({ id: path, data: {
        path, revision, title, html, indexAfter, hasTitle: Boolean(firstTitle), headings,
      } });
      store.set({ id: path, data });
    }
    logger.info(`Rendered ${documents.length} software documents from ${revision.slice(0, 7)}.`);
  },
};
