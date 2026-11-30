export const softwareHome = '/platform/software/';
export const repository = 'pico-humanoid/pico-packages';
export const branch = 'main';
export const snapshotFile = '.cache/software-docs.json';

export const projects = [
  { directory: 'pico_py', title: 'Python SDK', description: '使用 Python 读取设备遥测、发送指令和调试串口。', icon: 'code' },
  { directory: 'pico_ws', title: 'ROS 2 工作空间', description: '构建和运行机器人驱动，通过话题与服务接入控制程序。', icon: 'cpu' },
  { directory: 'pico_tools', title: '辅助工具', description: '使用虚拟 MCU 等工具验证串口收发和联调流程。', icon: 'cog' },
];

export interface SoftwareSnapshot {
  revision: string;
  documents: { path: string; markdown: string }[];
}

export function isSoftwareDocument(path: string) {
  return path === 'README.md' ||
    (/\.md$/i.test(path) && projects.some(project => path.startsWith(`${project.directory}/`)));
}

export function encodePath(path: string) {
  return path.split('/').map(encodeURIComponent).join('/');
}

export function softwareSlug(path: string) {
  return path.replace(/(?:^|\/)README\.md$/i, '').replace(/\.md$/i, '');
}

export function softwareUrl(path: string) {
  const slug = softwareSlug(path);
  return slug ? `${softwareHome}${encodePath(slug)}/` : softwareHome;
}
