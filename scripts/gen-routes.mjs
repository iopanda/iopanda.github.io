// 为每个路由生成一份静态 HTML（标题、描述、OG 标签），
// 让 /blog、/projects、/blog/<slug> 在 GitHub Pages 上直接返回 200，
// 并且分享到聊天工具时能显示正确的标题与简介。页面内容仍由 React 接管。
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const postsDir = path.join(root, 'src/content/posts');
const ORIGIN = 'https://iopanda.github.io';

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

const template = await readFile(path.join(dist, 'index.html'), 'utf8');
const files = (await readdir(postsDir)).filter((file) => file.endsWith('.md'));

const posts = [];
for (const file of files) {
  const raw = await readFile(path.join(postsDir, file), 'utf8');
  const data = parseFrontmatter(raw);
  if (data.draft === true) continue;
  posts.push({
    slug: file.replace(/\.md$/, ''),
    title: String(data.title ?? ''),
    summary: String(data.summary ?? ''),
    date: String(data.date ?? ''),
    category: String(data.category ?? ''),
  });
}

const routes = [
  { path: '/blog', title: '手记', type: 'website', description: '按类别归档的学习与做事记录：AI 基础、架构方法、企业管理、碎碎念。' },
  { path: '/projects', title: '造物', type: 'website', description: '自己写的开源项目：每个解决一个具体问题，附仓库与截图。' },
  ...posts.map((post) => ({
    path: `/blog/${post.slug}`,
    title: post.title,
    type: 'article',
    description: post.summary || `${post.category} · ${post.date}`,
  })),
];

const hasOgImage = existsSync(path.join(dist, 'og.png'));

function escapeHtml(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

console.log(`==> 生成 ${routes.length} 个静态路由`);

for (const route of routes) {
  const fullTitle = `${route.title} · iopanda`;
  const url = `${ORIGIN}${route.path}`;
  const description = escapeHtml(route.description);

  let html = template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(fullTitle)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/>/s,
      `<meta name="description" content="${description}" />`,
    );

  const head = [
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="${route.type}" />`,
    `<meta property="og:site_name" content="iopanda" />`,
    `<meta property="og:title" content="${escapeHtml(fullTitle)}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${url}" />`,
    hasOgImage ? `<meta property="og:image" content="${ORIGIN}/og.png" />` : '',
    `<meta name="twitter:card" content="${hasOgImage ? 'summary_large_image' : 'summary'}" />`,
  ]
    .filter(Boolean)
    .join('\n    ');

  html = html.replace('</head>', `  ${head}\n  </head>`);

  // 写成 blog.html / blog/<slug>.html：GitHub Pages 会用它们响应无扩展名的路径，
  // 既不产生 /blog/ 这样的 301，也不会和同名目录（例如 /media/projects）冲突。
  const target = path.join(dist, `${route.path.replace(/^\//, '')}.html`);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, html, 'utf8');
}

console.log('==> 完成');
