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

export function projectTrees(paths: string[]) {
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
    sortTree(tree);
    return { ...project, tree, href: softwareUrl(`${project.directory}/README.md`) };
  });
}

export function flattenTree(node: SoftwareNode): string[] {
  const current = node.document ? [node.document] : [];
  return current.concat(node.children.flatMap(flattenTree));
}
