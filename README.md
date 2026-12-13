# iopanda.github.io

个人站点：主页介绍、按类别分组的手记、开源项目展示。纯静态，托管在 GitHub Pages。

- 线上地址：<https://iopanda.github.io/>
- 技术栈：React 19 + TypeScript + Vite + React Router + react-markdown
- 主题：亮 / 暗两套，默认跟随操作系统，可手动切换（三态：跟随系统 → 明亮 → 黑暗）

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
  site.config.ts          # 站点名、个人简介、导航文案、四个分类
  theme.tsx               # 主题状态（系统 / 明亮 / 黑暗）
  env.d.ts                # __GIT_SHA__ 的类型声明（页脚 Rev 用）
  content/
    posts.ts              # 读取 posts/*.md，解析 frontmatter
    posts/*.md            # 文章，一个文件一篇
    projects.ts           # 开源项目数据
  components/
    Layout.tsx            # 顶栏、页脚仪表盘（位置 / 时间 / 代码 / 内容 + 主题开关）
    DotGrid.tsx           # 全屏点阵背景（鼠标靠近时被推开）
    MatrixOverlay.tsx     # 彩蛋：全屏字符雨
    Row.tsx               # 列表行（箭头 + 标题 + 右侧元信息）
  pages/                  # Home / Blog / BlogPost / Projects / NotFound
  styles/global.css       # 设计令牌与全部样式
public/
  media/projects/*        # 项目截图
  404.html                # GitHub Pages 的 SPA 深链接回退
scripts/
  gen-routes.mjs          # 生成静态路由入口 + 部署脚本用到的 gh-pages 清单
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

改版时只需要动 `src/styles/global.css` 顶部的变量：`--accent` 换主色，`--col` 改列宽，`--text-prose` 改正文字号。

## 我要改什么

### 1. 个人介绍与入口文案

只改 `src/site.config.ts`：

| 字段 | 说明 |
| --- | --- |
| `site.name` | 站点名与署名（页头、页脚、首页大标题） |
| `site.role` | 一句话定位 |
| `site.intro` | 首页自我介绍，数组，每个元素一段 |
| `site.location` | 页脚显示的位置 |
| `site.links.github` / `email` | 社交链接，邮箱留空则不显示 |
| `nav` | 三个入口的文案：`手记` / `造物` / `源码` |
| `categories` | 四个分类的名称与一句话说明 |

入口命名思路：`手记`（博客，强调一手记录而非出版物）、`造物`（开源项目，动手做出来的东西）、`源码`（直达 GitHub，说明通向代码而不是又一个列表页）。想换成「博客 / 项目 / GitHub」这类直白说法，改 `nav` 一处即可。

### 2. 写文章

在 `src/content/posts/` 新建 `<slug>.md`，文件名就是 URL：`src/content/posts/my-note.md` → `/blog/my-note`。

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

- `category` 必须是 `AI 基础` / `架构方法` / `企业管理` / `碎碎念` 之一，写错会直接构建失败并提示可选值（这是故意的，避免文章悄悄归错类）。
- `date` 必须是 `YYYY-MM-DD`，列表按它倒序。
- `draft: true` 的文章不会出现在站点上，方便先写一半。
- 分类定义在 `src/site.config.ts` 的 `categories` 里，顺序即页面上的分组顺序。

### 3. 加开源项目

编辑 `src/content/projects.ts`，复制一段改字段；截图放到 `public/media/projects/`，`cover` 写 `/media/projects/<文件名>`。

```ts
{
  slug: 'my-project',
  name: 'my-project',
  repo: 'iopanda/my-project',
  tagline: '一句话：它把什么变简单了',
  description: '两三句：解决什么问题、怎么用、为什么这样做。',
  tags: ['Go', 'CLI'],
  cover: '/media/projects/my-project.png',
  coverAlt: 'my-project 的界面截图',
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

## 构建产物里的静态路由

`npm run build` 结束后会跑 `scripts/gen-routes.mjs`，为 `/blog`、`/projects` 和每篇文章各写一份 `.html`（例如 `blog.html`、`blog/<slug>.html`，head 里带好 title / description / canonical / OG）。GitHub Pages 会用它们响应无扩展名路径，所以深链接是 200 而不是 404，分享到聊天工具也有正确的标题和 `og.png` 预览图。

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

- [ ] 用真实自我介绍替换 `site.config.ts` 里的占位文案
- [ ] 提供三个真实项目（repo + 截图），替换 `projects.ts` 的示例数据并删除 `placeholder`
- [ ] 可选：头像 / OG 预览图 / RSS
