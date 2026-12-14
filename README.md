# iopanda.github.io

个人站点：主页介绍、按类别分组的手记、开源项目展示。纯静态，托管在 GitHub Pages，中英双语。

- 线上地址：<https://iopanda.github.io/>（中文）· <https://iopanda.github.io/en/>（English）
- 技术栈：React 19 + TypeScript + Vite + React Router + react-markdown
- 主题：亮 / 暗两套，默认跟随操作系统，可手动切换（三态：跟随系统 → 明亮 → 黑暗）
- 语言：中文在 `/`，英文在 `/en`，两套页面在构建时各自生成，不做运行时翻译

## 本地开发

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # 类型检查 + 产物输出到 dist/
npm run preview  # 预览构建结果
```

> 彩蛋：暗色模式下首次打开首页有 10% 概率触发全屏 Matrix 终端（字符雨 + 打字效果，点击 / Esc / 7 秒后收起）。
> 想直接看效果，访问 `/?neo=1`；想确认它不出现，访问 `/?neo=0`。

## 目录结构

```
src/
  site.config.ts          # 站点名、社交链接、四个分类的 slug 与顺序
  i18n.tsx                # 中英文案（导航、标题、简介、分类名、页脚…）
  theme.tsx               # 主题状态（系统 / 明亮 / 黑暗）
  env.d.ts                # __GIT_SHA__ 与 virtual:posts-meta 的类型声明
  content/
    frontmatter.ts        # 极简 frontmatter 解析器（构建期与运行期共用）
    posts.ts              # 从虚拟模块读全部文章的元数据，按路径配对中英
    bodies.ts             # 正文按需动态 import（每篇一个 chunk，列表页不下正文）
    sections.ts           # 读 sections.json，栏目树的名称、简介、文章数
    sections.json         # 「AI 基础」的栏目树（由 Obsidian 知识库生成）
    posts/zh/*.md         # 中文文章，一个文件一篇
    posts/zh/ai-basics/** # 「AI 基础」按栏目分目录，文件名是两位序号（01.md）
    posts/en/*.md         # 英文译文，路径与中文一一对应
    projects.ts           # 开源项目数据（tagline / description 分语言）
  lib/
    meta.ts               # 设置 title / description / og 等（按语言前缀取路由）
    toc.ts                # 从 Markdown 里抽 h2/h3，生成锚点 id
  components/
    Layout.tsx            # 顶栏、页脚仪表盘（位置 / 时间 / 代码 / 内容 + 主题开关）
    DotGrid.tsx           # 全屏点阵背景（鼠标靠近时被推开）
    MatrixOverlay.tsx     # 彩蛋：全屏字符雨
    Row.tsx               # 列表行（箭头 + 标题 + 右侧元信息）
    Toc.tsx               # 文章右侧目录（滚动高亮 + 点击跳转）
    KnowledgeGraph.tsx    # 知识图谱 canvas（力导向、三种尺寸：整页 / 文章邻域 / 首页缩略）
    GraphPeek.tsx         # 文章侧栏的图谱缩略图按钮
    GraphModal.tsx        # 图谱大号模态框（本地 / 全站切换）
  lib/graph.ts            # 图谱数据：全站图与「本地图谱」的节点、权重
  pages/                  # Home / Blog / BlogRoute / SectionPage / BlogPost / Projects / Graph / NotFound
  styles/global.css       # 设计令牌与全部样式
public/
  media/projects/*        # 项目截图
  404.html                # GitHub Pages 的 SPA 深链接回退
scripts/
  gen-routes.mjs          # 为两种语言的每个路由生成静态 HTML（title / hreflang / OG）

「AI 基础」目前有 6 个栏目、400+ 篇文章（中英各一份），最终一级栏目页在 `/blog/ai-basics`，
文章地址形如 `/blog/ai-basics/frameworks/agent-frameworks/langgraph/01`。
文章的 frontmatter 由 `vite.config.ts` 里的 `postsMeta()` 插件在构建期抽成元数据，
正文由 `bodies.ts` 按需加载——所以首页和列表页不会下载 400 篇正文。
```

## 设计要点

整站按「窄单列 + 大留白 + 强排版」来做，参照 jhey.dev 的那套语言：

- **单列 600px**：`.frame` 最宽 1200，`.col` 锁 600，标题左对齐、右侧留白由背景点阵填充。
- **无卡片无阴影**：分隔只用 1px 发丝线，层次靠字号、字重与留白。
- **系统字体**：不加载任何 webfont；`--sans` 依次回落到 `Noto Sans CJK SC` / 苹方 / 雅黑，`--mono` 用于标签、日期、页脚。
- **一个强调色**：红色只出现在链接下划线、hover、当前项下划线、页脚主题开关；正文一律中性灰。
- **点阵背景**：`DotGrid.tsx` 用一张全屏 canvas 画 26px 间距的点，鼠标附近被推开再弹回；颜色读 `--dot`，切换主题时用 `MutationObserver` 重绘。
- **页脚仪表盘**：位置、东京时间（`Asia/Tokyo`，30 秒刷新）、GitHub、内容数量，外加版本号 `Rev <git sha>`（构建时由 `vite.config.ts` 注入 `__GIT_SHA__`）。
- **对比度**：正文 `#3c3c3c` / `#d7d7d7`，次要文字亮色 `#6b6b6b`、暗色 `#919191`，均 ≥ 4.5:1。
- **文章目录**：正文 600px 右侧留一条 200px 的窄栏（`justify-content: space-between` 顶到内容右缘），`Toc.tsx` 解析 h2/h3、补锚点、滚动时高亮当前节；窄于 1120px 自动收起。
- **知识图谱**：`/graph` 只把手记和标签连成一张图——分类是抽屉，不是知识，所以图上没有分类节点。数据完全来自 frontmatter（`tags`），不额外维护。`KnowledgeGraph.tsx` 是手写的力导向，几条规则照着 Obsidian 的观感来：
  - **密度自适应**：`spread = sqrt(n / 120)`（上限 2.4）同时放大弹簧静止长度与斥力，节点越多，世界里铺得越开；节点超过 180 个时不再把整张图硬塞进一屏，而是以 90% 缩放置于图的中心，要看全貌自己缩出去。
  - **缩放决定细节**（LOD）：默认只画手记和有分量的标签（连接数 ≥ 2），只被一篇文章用过的叶子标签在 `zoom ≥ 1.15` 时才出现；标签阈值也随缩放变化（`zoom ≥ 1.3` 显示 3 度以上，`0.9` 以上显示 8 度以上，再远只留最重的那些）。
  - 其余：斥力按画布长宽比做各向异性、弹簧沿边、拖节点、拖背景平移、滚轮缩放、悬停高亮邻居并可点进文章；主题切换时从 CSS 变量重读颜色。
  - 三种视图：整页图、文章页的**本地图谱**（当前这篇 + 它的标签 + 共享标签的邻居，当前节点带虚线环）、首页缩略图（`variant="mini"`，始终缩放到刚好装下，只标关键节点，整块可点进 `/graph`）。文章页的本地图谱在右侧栏、目录上方；点它会打开大号模态框（`GraphModal.tsx`，portal 渲染，可在「本地图谱 / 全站图谱」间切换，Esc 或点遮罩关闭，打开时锁定页面滚动），窄屏下缩略图换成正文顶部的一个入口按钮。

改版时只需要动 `src/styles/global.css` 顶部的变量：`--accent` 换主色，`--col` 改列宽，`--text-prose` 改正文字号。

## 我要改什么

### 1. 个人介绍与入口文案

分两个文件：

| 文件 | 放什么 |
| --- | --- |
| `src/site.config.ts` | `site.name`（站点名与署名）、`site.links.github` / `email`、`categories`（分类 slug 与顺序） |
| `src/i18n.tsx` | 两种语言各自的 `role` / `intro` / `nav` / `location` / 分类名与说明 / 页脚文案 |

`strings.zh` 与 `strings.en` 结构完全一致，改文案时两边都要改；只改一边会缺少对应语言的文字（构建不会报错，但页面上会少一句）。

入口命名思路：`手记 / Writing`（博客，强调一手记录而非出版物）、`造物 / Making`（开源项目，动手做出来的东西）、`源码 / Code`（直达 GitHub，说明通向代码而不是又一个列表页）。想换成「博客 / 项目 / GitHub」这类直白说法，改 `nav` 一处即可（两种语言各改一次）。

### 2. 写文章

中文写在 `src/content/posts/zh/<slug>.md`，英文写在 `src/content/posts/en/<slug>.md`，同路径视为同一篇的译文。文件名就是 URL：`zh/my-note.md` → `/blog/my-note`，`en/my-note.md` → `/en/blog/my-note`。

「AI 基础」是课程式的三层结构，中文放在 `src/content/posts/zh/ai-basics/<栏目>/<NN>.md`，URL 是 `/blog/ai-basics/<栏目>/<NN>`；栏目页由 `src/content/sections.json` 驱动，增删栏目时同步改这个文件（或重跑生成脚本）。文章 frontmatter 多一个 `keywords` 字段（行内数组），会显示在正文末尾。

英文缺失也能发布：英文站会回落到中文原文，并在正文上方标一条「还没翻译」的提示（见 `BlogPost.tsx` 的 `.translated-note`）。

```markdown
---
title: 标题
date: 2026-12-13
category: 架构方法
summary: 一句话摘要，显示在列表里
tags: [架构, 决策]
draft: false
---

正文用 Markdown 写，支持 GFM 表格与代码高亮。
```

- `category` 写 slug（`ai-basics` / `architecture` / `management` / `musings`）或任一语言下的分类名（`AI 基础`、`AI Basics`……）都行；写错会直接构建失败并提示可选值（这是故意的，避免文章悄悄归错类）。
- `date` 必须是 `YYYY-MM-DD`，列表按它倒序。
- `draft: true` 的文章不会出现在站点上，方便先写一半。
- 分类的 slug 与顺序在 `src/site.config.ts` 的 `categories`，两种语言的名字与说明在 `src/i18n.tsx`。
- `tags` 会变成知识图谱里的标签节点（`/graph`）。小写后相同的标签合并成一个节点，所以 `RAG` 和 `rag` 会连在一起；分类不进图谱。

### 3. 加开源项目

编辑 `src/content/projects.ts`，复制一段改字段；截图放到 `public/media/projects/`，`cover` 写 `/media/projects/<文件名>`。文案字段都是 `{ zh, en }`，两种语言各写一份。

```ts
{
  slug: 'my-project',
  name: 'my-project',
  repo: 'iopanda/my-project',
  tagline: {
    zh: '一句话：它把什么变简单了',
    en: 'One line: what it makes easier',
  },
  description: {
    zh: '两三句：解决什么问题、怎么用、为什么这样做。',
    en: 'Two or three sentences: the problem, the usage, the why.',
  },
  tags: { zh: ['Go', 'CLI'], en: ['Go', 'CLI'] },
  cover: '/media/projects/my-project.png',
  coverAlt: { zh: 'my-project 的界面截图', en: 'Screenshot of my-project' },
  year: '2026',
}
```

> 当前三个项目（atlas / kettle / tangram）是占位示例，带 `placeholder: true` 会显示「示例」角标。换成真实项目时删掉该字段即可。

### 4. 截图与图片

- 项目封面：`public/media/projects/`，建议 16:10，宽度 ≥ 1200px。
- **不要**把图片放到 `public/projects/`：那会和 `/projects` 路由撞车（GitHub Pages 会把 `/projects` 当成目录）。

## 主题

- 首次访问用系统主题；点页头右侧按钮循环：跟随系统 → 明亮 → 黑暗。
- 选择存在 `localStorage['iopanda-theme']`，`index.html` 里的内联脚本会在首屏渲染前应用，避免闪白。
- 颜色全部是 `src/styles/global.css` 顶部的 CSS 变量，改一处全站生效；正文里的小字颜色已按 4.5:1 对比度调过。

## 中英双语

- 两套平行路由：`/`、`/blog`、`/projects` 是中文；`/en`、`/en/blog`、`/en/projects` 是英文。切换语言只换路径，浏览器里没有翻译词典，也没有运行时译文。
- 文案在 `src/i18n.tsx`，页面统一用 `useStrings()` / `useLocale()` 读取；站内链接用 `localize(path, locale)` 加前缀。
- 文章按语言分目录，同名 slug 自动配对；缺译时回落中文并提示。
- 语言选择记在 `localStorage['iopanda-lang']`：选过英文的人再打开 `/` 会自动进 `/en`；点顶栏的语言按钮或页脚 `ZH / EN` 可以改回来。
- `<html lang>` 跟着当前语言走（中文 `zh-CN`、英文 `en`），`document.title` 与描述也按语言设置。

## 构建产物里的静态路由

`npm run build` 结束后会跑 `scripts/gen-routes.mjs`，为两种语言的每个页面各写一份 `.html`（例如 `blog.html`、`blog/<slug>.html`、`graph.html`、`en/graph.html`、`en/blog/<slug>.html`），head 里带好 `<html lang>`、title / description、canonical、`hreflang`（zh-CN / en / x-default）、`og:locale` 与 `og.png`。GitHub Pages 会用它们响应无扩展名路径，所以深链接是 200 而不是 404，分享到聊天工具也有正确语言的标题和预览图。

分享图模板在 `scripts/og.html`，改了之后用 Chrome 重新截一张：

```bash
google-chrome --headless --hide-scrollbars --window-size=1200,630 \
  --screenshot=public/og.png scripts/og.html
```

## 部署

发布源是 `gh-pages` 分支（Pages 配置为 legacy / branch，无需 Actions）。

```bash
npm run deploy   # 构建后强制推送到 gh-pages
```

`scripts/deploy.sh` 会在临时目录里提交 `dist/` 并 `git push --force origin HEAD:gh-pages`。

另外保留了 `.github/workflows/pages.yml`（GitHub Actions 发布），目前只支持手动触发：本账号处于 billing lock，任何 workflow 都起不来（旧站日志原文 `The job was not started because your account is locked due to a billing issue.`）。计费恢复后取消 `push` 触发注释即可。

## 已知待补

- [ ] 用真实自我介绍替换 `src/i18n.tsx` 里的占位文案（中英各一份）
- [ ] 提供三个真实项目（repo + 截图），替换 `projects.ts` 的示例数据并删除 `placeholder`
- [ ] 可选：头像 / OG 预览图 / RSS
