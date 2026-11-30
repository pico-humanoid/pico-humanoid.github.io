# PICO-Humanoid Website

PICO-Humanoid 官网框架，使用 Astro 生成静态多页面网站。

## 本地开发

需要 Node.js 24 或更新的兼容版本，以及 npm。

```sh
npm ci
npm run docs:sync
npm run dev
```

访问终端显示的本地地址，通常为 `http://127.0.0.1:4321/`。

```sh
npm run check
npm run build
npm run verify
npm run preview
```

`dist/` 是可部署的静态产物。`verify` 检查生成页面、内部链接、章节锚点、图片和站点地图。需要预览本地已提交的文档时，可先运行 `npm run docs:sync -- --git-dir ../pico-packages/.git`。该命令也会读取同级目录中已有的硬件和固件仓库，缺少的仓库仍从 GitHub 获取。

## 初版范围

- PICO简介：项目首页与四项技术入口。
- 使用指南：平台文档占位及组织 `.github` 中的工具链、MCP 指南入口。
- 平台技术：机械设计、电气设计、固件设计，以及由 PICO-Packages 生成的软件首页和文档。
- 研究成果：相关论文占位页。
- 关于我们：实验室外链、开发/贡献团队占位页。
- 搜索和语言入口点击显示建设中提示；日夜切换可用并记住选择。

页面与导航内容在 `src/data/site.ts` 中集中维护。通用内容页共用 `src/pages/[...slug].astro`，平台技术文档共用 `src/pages/platform/[...document].astro`。

软件文档维护在 [pico-packages](https://github.com/pico-humanoid/pico-packages) 的 `main` 分支。`npm run docs:sync` 获取同一个提交中的根 `README.md` 和 `pico_py/`、`pico_ws/`、`pico_tools/` 下的 Markdown。缓存位于忽略提交的 `.cache/`，由 Astro 读取并构建软件首页、项目页和章节链接。

机械、电气和固件文档分别来自 [pico-mechanism](https://github.com/pico-humanoid/pico-mechanism)、[pico-electronics](https://github.com/pico-humanoid/pico-electronics) 和 [pico-firmware](https://github.com/pico-humanoid/pico-firmware) 的 `main` 分支。只导入各仓库根目录的 `docs/` 下的 Markdown，目录不存在或没有 Markdown 时显示「暂无文档」。如果有 `docs/README.md`，它是文档入口，否则以导航中的第一篇为入口。

Logo 位于 `public/assets/PICO.png`，来自组织 `.github/profile/assets/PICO.png`。网站独立保存该资源；后续品牌更新时同步替换。图片用于首屏、导航、站点图标和社交分享。

## GitHub Pages 发布

网站目标地址：`https://pico-humanoid.github.io/`。

1. 在本仓库的 **Settings → Pages → Build and deployment** 中选择 **GitHub Actions**。
2. 将通过本地检查的源代码推送到 `main`，或在 Actions 中手动运行 **Build and deploy website**。
3. 工作流完成构建、检查与部署后，在 `github-pages` 环境中访问部署地址。

推送到 `main`、手动运行工作流或每小时的第 17 和第 47 分钟，都会同步文档并发布站点。Pull Request 运行构建检查。同步或检查失败时，网站继续提供上一次成功部署的版本。

这是组织站点，Astro 的 `site` 为 `https://pico-humanoid.github.io`，不设置仓库名称作为 `base`。各子页面可直接打开和刷新，404 页面由 `dist/404.html` 提供。

部署工作流依赖 GitHub Pages 与 Actions 已启用；仓库可见性和组织设置需允许发布。
