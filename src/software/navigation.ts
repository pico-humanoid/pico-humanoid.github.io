import { projects, softwareUrl } from './paths';

export interface SoftwareNode {
  name: string;
  document?: string;
  children: SoftwareNode[];
}

const order = new Map([['overview.md', 0], ['quick_start.md', 1]]);
const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

function sortTree(node: SoftwareNode) {
  node.children.sort((a, b) => (order.get(a.name) ?? 2) - (order.get(b.name) ?? 2) ||
    collator.compare(a.name, b.name) || a.name.localeCompare(b.name, 'en'));
  node.children.forEach(sortTree);
}

function promoteDocsContents(node: SoftwareNode): SoftwareNode {
  const children = node.children.flatMap(child => {
    const group = promoteDocsContents(child);
    if (child.name.toLowerCase() !== 'docs') return [group];
    if (!group.document) return group.children;
    return [{ name: 'README.md', document: group.document, children: [] }, ...group.children];
  });
  return { ...node, children };
}

export function projectTrees(paths: string[], { promoteDocs = false } = {}) {
  return projects.map(project => {
    const tree: SoftwareNode = { name: project.directory, children: [] };
    for (const path of paths.filter(path => path.startsWith(`${project.directory}/`))) {
      const segments = path.split('/').slice(1);
      if (segments.at(-1)?.toLowerCase() === 'readme.md') segments.pop();
      let node = tree;
      for (const name of segments) {
        let child = node.children.find(entry => entry.name === name);
        if (!child) {
          child = { name, children: [] };
          node.children.push(child);
        }
        node = child;
      }
      node.document = path;
    }
    const navigation = promoteDocs ? promoteDocsContents(tree) : tree;
    sortTree(navigation);
    return { ...project, tree: navigation, href: softwareUrl(`${project.directory}/README.md`) };
  });
}

export function flattenTree(node: SoftwareNode): string[] {
  const current = node.document ? [node.document] : [];
  return current.concat(node.children.flatMap(flattenTree));
}
