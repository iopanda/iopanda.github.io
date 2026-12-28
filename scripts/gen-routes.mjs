// 为每个路由生成一份静态 HTML（标题、描述、OG 标签、hreflang），
// 让 /blog、/en/blog、/blog/<slug> 这些路径在 GitHub Pages 上直接返回 200，
// 并且分享到聊天工具时能显示对应语言的标题与简介。页面内容仍由 React 接管。
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const postsDir = path.join(root, 'src/content/posts');
const ORIGIN = 'https://iopanda.github.io';

const LOCALES = [
  {
    code: 'zh',
    htmlLang: 'zh-CN',
    ogLocale: 'zh_CN',
    prefix: '',
    blog: {
      title: '手记',
      description: '按类别归档的学习与做事记录：AI 基础、架构方法、技术手记、企业管理、碎碎念。',
    },
    projects: {
      title: '造物',
      description: '自己写的开源项目：每个解决一个具体问题，附仓库与截图。',
    },
    graph: {
      title: '图谱',
      description: '手记、分类与标签连成一张可拖动、可缩放的知识图谱。',
    },
    about: {
      title: '关于这里',
      description: '关于这个站点：它是什么、这里有什么、关于作者，以及从哪里开始。',
    },
    home: {
      description: '在东京做后端与基础设施。这里记录读过、写过、以及想明白的。',
    },
    categoryOf: null,
  },
  {
    code: 'en',
    htmlLang: 'en',
    ogLocale: 'en_US',
    prefix: '/en',
    blog: {
      title: 'Writing',
      description: 'Notes on AI, architecture, tech notes, and engineering management, grouped by category.',
    },
    projects: {
      title: 'Making',
      description: 'Open-source tools I wrote: each solves one concrete problem, with repo and screenshot.',
    },
    graph: {
      title: 'Graph',
      description: 'Notes, categories and tags linked into one draggable, zoomable graph.',
    },
    about: {
      title: 'About this place',
      description: 'About this site: what it is, what you will find here, the author, and where to start.',
    },
    home: {
      description: 'Backend and infrastructure in Tokyo. Notes on what I read, what I build, and what clicked.',
    },
    categoryOf: null,
  },
];

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
    if (!kv) continue;
    let value = kv[2].trim();
    if (value.startsWith('[') && value.endsWith(']')) {
      value = value
        .slice(1, -1)
        .split(',')
        .map((item) => item.trim().replace(/^['"]|['"]$/g, ''))
        .filter(Boolean);
    } else {
      value = value.replace(/^['"]|['"]$/g, '');
      if (value === 'true') value = true;
      if (value === 'false') value = false;
    }
    data[kv[1]] = value;
  }
  return data;
}

async function walkMarkdown(dir, base = '') {
  if (!existsSync(dir)) return [];
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...(await walkMarkdown(path.join(dir, entry.name), rel)));
    else if (entry.name.endsWith('.md')) files.push(rel);
  }
  return files;
}

async function readPosts(locale) {
  const dir = path.join(postsDir, locale);
  const files = await walkMarkdown(dir);
  const posts = [];
  for (const file of files) {
    const raw = await readFile(path.join(dir, file), 'utf8');
    const data = parseFrontmatter(raw);
    if (data.draft === true) continue;
    posts.push({
      url: `/blog/${file.replace(/\.md$/, '')}`,
      title: String(data.title ?? ''),
      summary: String(data.summary ?? ''),
      date: String(data.date ?? ''),
      category: String(data.category ?? ''),
    });
  }
  return posts;
}

async function readSections() {
  const file = path.join(root, 'src/content/sections.json');
  if (!existsSync(file)) return [];
  const data = JSON.parse(await readFile(file, 'utf8'));
  return data.nodes.filter((node) => node.count > 0);
}

const template = await readFile(path.join(dist, 'index.html'), 'utf8');
const posts = {};
for (const locale of LOCALES) posts[locale.code] = await readPosts(locale.code);
const sections = await readSections();

/** 每种语言的页面清单；英文站包含还没翻译、回落成中文的文章 */
function routesFor(locale, sections) {
  const own = new Set(posts[locale.code].map((post) => post.url));
  const fallback = locale.code === 'en' ? posts.zh.filter((post) => !own.has(post.url)) : [];
  const list = [...posts[locale.code], ...fallback];
  const prefix = locale.prefix;
  const name = (section) => (locale.code === 'zh' ? section.zh_name : section.en_name);
  const blurb = (section) => (locale.code === 'zh' ? section.zh_blurb : section.en_blurb);

  return [
    {
      path: prefix === '' ? '/' : prefix,
      title: '',
      type: 'website',
      description: locale.home.description,
    },
    {
      path: `${prefix}/blog`,
      title: locale.blog.title,
      type: 'website',
      description: locale.blog.description,
    },
    {
      // 栏目树的根：客户端会跳回 /blog?c=ai-basics，这里只需要一个可由 Pages 直接返回的 HTML
      path: `${prefix}/blog/ai-basics`,
      title: locale.code === 'zh' ? 'AI 基础' : 'AI Basics',
      type: 'website',
      description:
        locale.code === 'zh'
          ? '从模型、智能体、框架到工具与论文的 AI 笔记。'
          : 'Notes on models, agents, frameworks, tooling and papers.',
    },
    ...sections.map((section) => ({
      path: `${prefix}/blog/ai-basics/${section.path}`,
      title: name(section),
      type: 'website',
      description: blurb(section) || locale.blog.description,
    })),
    {
      path: `${prefix}/projects`,
      title: locale.projects.title,
      type: 'website',
      description: locale.projects.description,
    },
    {
      path: `${prefix}/graph`,
      title: locale.graph.title,
      type: 'website',
      description: locale.graph.description,
    },
    {
      path: `${prefix}/about`,
      title: locale.about.title,
      type: 'website',
      description: locale.about.description,
    },
    ...list.map((post) => ({
      path: `${prefix}${post.url}`,
      title: post.title,
      type: 'article',
      description: post.summary || `${post.category} · ${post.date}`,
    })),
  ];
}

const hasOgImage = existsSync(path.join(dist, 'og.png'));

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function counterpart(localeCode, routePath) {
  if (localeCode === 'zh') {
    return routePath === '/' ? '/en' : `/en${routePath}`;
  }
  return routePath.replace(/^\/en(?=\/|$)/, '') || '/';
}

console.log(`==> 生成静态路由（zh / en）`);

for (const locale of LOCALES) {
  for (const route of routesFor(locale, sections)) {
    const fullTitle = route.title ? `${route.title} · iopanda` : 'iopanda';
    const url = `${ORIGIN}${route.path}`;
    const description = escapeHtml(route.description);
    const other = counterpart(locale.code, route.path);
    const otherLocale = locale.code === 'zh' ? LOCALES[1] : LOCALES[0];
    const zhPath = locale.code === 'zh' ? route.path : other;
    const enPath = locale.code === 'en' ? route.path : other;

    let html = template
      .replace(/<html\s+lang="[^"]*"/, `<html lang="${locale.htmlLang}"`)
      .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(fullTitle)}</title>`)
      .replace(
        /<meta\s+name="description"\s+content="[^"]*"\s*\/>/s,
        `<meta name="description" content="${description}" />`,
      );

    const head = [
      `<link rel="canonical" href="${url}" />`,
      `<link rel="alternate" hreflang="zh-CN" href="${ORIGIN}${zhPath}" />`,
      `<link rel="alternate" hreflang="en" href="${ORIGIN}${enPath}" />`,
      `<link rel="alternate" hreflang="x-default" href="${ORIGIN}${zhPath}" />`,
      `<meta property="og:type" content="${route.type}" />`,
      `<meta property="og:site_name" content="iopanda" />`,
      `<meta property="og:title" content="${escapeHtml(fullTitle)}" />`,
      `<meta property="og:description" content="${description}" />`,
      `<meta property="og:url" content="${url}" />`,
      `<meta property="og:locale" content="${locale.ogLocale}" />`,
      `<meta property="og:locale:alternate" content="${otherLocale.ogLocale}" />`,
      hasOgImage ? `<meta property="og:image" content="${ORIGIN}/og.png" />` : '',
      `<meta name="twitter:card" content="${hasOgImage ? 'summary_large_image' : 'summary'}" />`,
    ]
      .filter(Boolean)
      .join('\n    ');

    html = html.replace('</head>', `  ${head}\n  </head>`);

    // 写成 blog.html / blog/<slug>.html：GitHub Pages 会用它们响应无扩展名的路径，
    // 既不产生 /blog/ 这样的 301，也不会和同名目录（例如 /media/projects）冲突。
    const relative = route.path === '/' ? 'index.html' : `${route.path.replace(/^\//, '')}.html`;
    const target = path.join(dist, relative);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, html, 'utf8');
  }
}

console.log('==> 完成');
