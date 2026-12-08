import { branch, encodePath, isSoftwareDocument, projects, repository, softwareSlug, softwareUrl } from '../software/paths.ts';

export const snapshotFile = '.cache/platform-docs.json';
export const platformDocsDirectory = 'docs';

export const platformDocSources = [
  { section: 'firmware', repository: 'pico-humanoid/pico-firmware', branch },
  { section: 'mechanism', repository: 'pico-humanoid/pico-mechanism', branch },
  { section: 'electronics', repository: 'pico-humanoid/pico-electronics', branch },
] as const;

export const docSources = [{ section: 'software', repository, branch }, ...platformDocSources] as const;
export type DocSource = (typeof docSources)[number];
export type DocSection = DocSource['section'];

export const firmwareReleaseDocs = {
  repository: 'pico-humanoid/pico-firmware',
  revision: 'f3ee7dd517e707ff0154c1081409d9d85b474ed6',
  paths: ['docs/desktop-workbench.md', 'docs/pid-sim-ros2-protocol.md'],
} as const;

export interface DocumentSnapshot {
  revision: string;
  documents: { path: string; markdown: string; revision?: string }[];
}

export type SiteDocumentSnapshot = Record<DocSection, DocumentSnapshot>;

export const requiredSoftwareDocs = ['README.md', ...projects.map(project => `${project.directory}/README.md`)];

export function isSourceDocument(section: DocSection, path: string) {
  if (section === 'software') return isSoftwareDocument(path);
  return path.startsWith(`${platformDocsDirectory}/`) && /\.md$/i.test(path);
}

export function documentUrl(section: DocSection, path: string) {
  if (section === 'software') return softwareUrl(path);
  const root = `/platform/${section}/${platformDocsDirectory}/`;
  const slug = softwareSlug(path.slice(platformDocsDirectory.length + 1));
  return slug ? `${root}${encodePath(slug)}/` : root;
}
