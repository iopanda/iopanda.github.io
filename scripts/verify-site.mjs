#!/usr/bin/env node
/**
 * 站点硬性验收：统计页面、检查断链、必需标记与依赖。
 * 运行：node scripts/verify-site.mjs（需先 npm run build）
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();
const dist = path.join(root, 'dist');

if (!existsSync(dist)) {
  console.error('[FAIL] dist 不存在，请先运行 npm run build');
  process.exit(1);
}

function walk(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else files.push(full);
  }
  return files;
}

const allFiles = walk(dist);
const htmlFiles = allFiles.filter((file) => file.endsWith('.html'));

function aiParts(file) {
  const relative = path.relative(dist, file).replaceAll('\\', '/');
  return relative.split('/');
}

let home = 0;
let chapters = 0;
let sections = 0;
let subsections = 0;
let articles = 0;
let graphPages = 0;

for (const file of htmlFiles) {
  const parts = aiParts(file);
  if (parts.length === 1 && parts[0] === 'index.html') home += 1;
  if (parts[0] !== 'ai') continue;
  if (parts.length === 2 && parts[1] === 'index.html') continue;
  if (parts.length === 3 && parts[1] === 'graph' && parts[2] === 'index.html') graphPages += 1;
  else if (parts.length === 3 && parts[2] === 'index.html') chapters += 1;
  else if (parts.length === 4 && parts[3] === 'index.html') sections += 1;
  else if (parts.length === 5 && parts[4] === 'index.html') subsections += 1;
  else if (parts.length === 6 && parts[5] === 'index.html') articles += 1;
}

const aiIndex = path.join(dist, 'ai', 'index.html');
const aiCounts = {
  columnHome: existsSync(aiIndex) ? 1 : 0,
  chapters,
  sections,
  subsections,
  articles,
};

const failures = [];

function check(label, ok, detail = '') {
  if (ok) {
    console.log(`[PASS] ${label}${detail ? ` — ${detail}` : ''}`);
  } else {
    failures.push(label);
    console.error(`[FAIL] ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

/* 1. 页面数 */
console.log('\n== 页面统计 ==');
console.log(`首页: ${home}`);
console.log(`专栏首页: ${aiCounts.columnHome}`);
console.log(`章页: ${chapters}`);
console.log(`节页: ${sections}`);
console.log(`小节页: ${subsections}`);
console.log(`文章页: ${articles}`);
console.log(`关系图页: ${graphPages}`);
console.log(`HTML 总数: ${htmlFiles.length}（加入关系图前为 665）`);

check('四层页面齐全', aiCounts.columnHome === 1 && chapters === 5 && sections === 33);
check(
  '文章页数量为 510',
  articles === 510,
  `实际 ${articles}；小节 ${subsections}`
);
check(
  '页面总数 = 之前 665 + 1',
  htmlFiles.length === 666 && graphPages === 1,
  `实际 ${htmlFiles.length} 个 HTML，关系图页 ${graphPages}`
);

/* 2. 断链 */
const linkPattern = /(?:href|src)="([^"]+)"/g;
const broken = [];
let checkedLinks = 0;

function resolveUrl(raw, fromFile) {
  if (!raw) return null;
  const value = raw.trim().replaceAll('&amp;', '&');
  if (!value || value.startsWith('//')) return null;
  if (/^(?:[a-zA-Z][a-zA-Z0-9+.-]*:|#)/.test(value)) return null;

  const clean = value.split('#')[0].split('?')[0];
  if (!clean) return null;

  let decoded;
  try {
    decoded = decodeURIComponent(clean);
  } catch {
    decoded = clean;
  }

  const absolute = decoded.startsWith('/')
    ? path.join(dist, decoded)
    : path.resolve(path.dirname(fromFile), decoded);

  if (existsSync(absolute) && statSync(absolute).isDirectory()) {
    return path.join(absolute, 'index.html');
  }
  return absolute;
}

for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  let match;
  while ((match = linkPattern.exec(html)) !== null) {
    const target = resolveUrl(match[1], file);
    if (!target) continue;
    checkedLinks += 1;
    if (!existsSync(target)) {
      broken.push({
        page: path.relative(dist, file).replaceAll('\\', '/'),
        href: match[1],
        target: path.relative(dist, target).replaceAll('\\', '/'),
      });
    }
  }
}

console.log(`\n== 断链检查 ==\n检查链接 ${checkedLinks} 个，断链 ${broken.length} 个`);
for (const item of broken.slice(0, 20)) {
  console.error(`  ${item.page} -> ${item.href} (${item.target})`);
}
check('断链为 0', broken.length === 0);

/* 3. 文章页必需元素 */
const firstArticle = htmlFiles.find((file) => aiParts(file).length === 6);
const articleHtml = firstArticle ? readFileSync(firstArticle, 'utf8') : '';
const articleMarkers = [
  ['树形大纲容器', /class="ai-tree"|data-ai-tree/.test(articleHtml)],
  ['主题切换按钮', /data-theme-toggle/.test(articleHtml)],
  ['TOC 容器', /data-ai-toc/.test(articleHtml)],
  ['阅读进度条', /data-reading-progress/.test(articleHtml)],
];
console.log('\n== 文章页标记 ==');
for (const [label, ok] of articleMarkers) check(label, ok);

/* 4. 首页专栏入口 */
const homeHtml = readFileSync(path.join(dist, 'index.html'), 'utf8');
console.log('\n== 首页专栏 ==');
check('首页含专栏卡片', /class="column-card"/.test(homeHtml));
check('首页含 AI 专栏', /AI 专栏/.test(homeHtml));
check('首页含统计信息', /class="column-stats"/.test(homeHtml));

/* 5. Obsidian 渲染 */
let callouts = 0;
let marks = 0;
let rawCallout = 0;
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  callouts += (html.match(/class="callout callout--/g) || []).length;
  marks += (html.match(/<mark[^>]*class="obsidian-highlight"/g) || []).length;
  if (html.includes('[!note]') || html.includes('[!warning]')) rawCallout += 1;
}
console.log('\n== Obsidian 语法 ==');
console.log(`callout 块: ${callouts}，高亮 mark: ${marks}`);
check('站点中存在 callout 渲染结果', callouts > 0);
check('站点中存在 ==高亮== 渲染结果', marks > 0);
check('没有残留 callout 标记', rawCallout === 0);

/* 6. 依赖 */
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const dependencies = Object.keys(pkg.dependencies || {}).sort();
console.log('\n== 依赖 ==');
console.log(dependencies.join(', '));
check('dependencies 只有 astro', dependencies.length === 1 && dependencies[0] === 'astro');

/* 7. Obsidian 自测 */
console.log('\n== Obsidian 自测 ==');
try {
  const output = execFileSync(process.execPath, ['scripts/test-obsidian-syntax.mjs'], {
    cwd: root,
    encoding: 'utf8',
  });
  console.log(output.trim());
  check('scripts/test-obsidian-syntax.mjs exit 0', true);
} catch (error) {
  console.error(error.stdout || '');
  check('scripts/test-obsidian-syntax.mjs exit 0', false);
}

/* 8. 关系图 */
console.log('\n== 关系图 ==');
const graphDataPath = path.join(dist, 'ai-graph.json');
const graphPagePath = path.join(dist, 'ai', 'graph', 'index.html');
const graphScriptPath = path.join(dist, 'ai-graph.js');

check('图数据文件存在', existsSync(graphDataPath), 'dist/ai-graph.json');
check('关系图页面存在', existsSync(graphPagePath), '/ai/graph/');
check('图脚本存在', existsSync(graphScriptPath), 'dist/ai-graph.js');

let graph = null;
try {
  graph = JSON.parse(readFileSync(graphDataPath, 'utf8'));
} catch (error) {
  console.error(`  无法解析图数据：${error.message}`);
}

if (graph) {
  const nodes = Array.isArray(graph.nodes) ? graph.nodes : [];
  const edges = Array.isArray(graph.edges) ? graph.edges : [];
  const degree = new Array(nodes.length).fill(0);
  let invalidEdges = 0;

  for (const edge of edges) {
    if (!Array.isArray(edge) || edge.length !== 2) {
      invalidEdges += 1;
      continue;
    }
    const [source, target] = edge;
    if (
      !Number.isInteger(source) ||
      !Number.isInteger(target) ||
      source < 0 ||
      target < 0 ||
      source >= nodes.length ||
      target >= nodes.length
    ) {
      invalidEdges += 1;
      continue;
    }
    degree[source] += 1;
    degree[target] += 1;
  }

  const orphans = degree.filter((value) => value === 0).length;
  const nodeShapeOk = nodes.every(
    (node, index) =>
      typeof node.id === 'string' &&
      typeof node.n === 'string' &&
      typeof node.t === 'string' &&
      Number.isInteger(node.c) &&
      Number.isInteger(node.s) &&
      Number.isInteger(node.sub) &&
      typeof node.href === 'string' &&
      node.href.startsWith('/ai/') &&
      Number.isInteger(node.deg) &&
      node.deg === degree[index]
  );
  const missingNodePages = nodes.filter(
    (node) => !existsSync(path.join(dist, node.href, 'index.html'))
  );

  console.log(`节点: ${nodes.length}`);
  console.log(`边: ${edges.length}`);
  console.log(`孤立节点: ${orphans}`);
  console.log(
    `原始文章级链接: ${graph.stats?.articleLinks ?? '?'}，重复: ${graph.stats?.duplicateLinks ?? '?'}，非文章级: ${graph.stats?.nonArticleLinks ?? '?'}，未解析: ${graph.stats?.unresolvedLinks ?? '?'}`
  );

  check('节点数为 510', nodes.length === 510, `实际 ${nodes.length}`);
  check('边数大于 0', edges.length > 0, `实际 ${edges.length}`);
  check('边索引全部合法', invalidEdges === 0, `非法边 ${invalidEdges}`);
  check('节点字段与度数齐全', nodeShapeOk);
  check('孤立节点统计一致', graph.stats?.orphans === orphans, `JSON ${graph.stats?.orphans}，重算 ${orphans}`);
  check('每个节点的 href 都有对应页面', missingNodePages.length === 0, `缺失 ${missingNodePages.length}`);
}

const graphHtml = existsSync(graphPagePath) ? readFileSync(graphPagePath, 'utf8') : '';
const aiHomeHtml = readFileSync(path.join(dist, 'ai', 'index.html'), 'utf8');
check('关系图页面含 canvas 元素', /<canvas\b/i.test(graphHtml));
check('关系图页面引用图脚本', /<script[^>]+src="[^"]*ai-graph\.js"/.test(graphHtml));
check('关系图页面含 noscript 兜底', /<noscript[\s>]/i.test(graphHtml));
check('关系图页面含列表模式链接', /href="\/ai\/"/.test(graphHtml) && /列表模式/.test(graphHtml));
check('AI 专栏首页含关系图入口', /href="\/ai\/graph\/"/.test(aiHomeHtml));
check('文章页侧边栏含关系图入口', /href="\/ai\/graph\/"/.test(articleHtml));

const graphScriptSource = existsSync(graphScriptPath)
  ? readFileSync(graphScriptPath, 'utf8')
  : '';
const graphScriptLines = graphScriptSource
  ? graphScriptSource.replace(/\n$/, '').split('\n').length
  : 0;
console.log(`图脚本: dist/ai-graph.js（${graphScriptLines} 行）`);

/* 入口 URL */
const sampleArticle = firstArticle
  ? `/${path.relative(dist, firstArticle).replaceAll('\\', '/').replace(/index\.html$/, '')}`
  : '/ai/';
console.log('\n== 入口 ==');
console.log(`首页: /`);
console.log(`专栏首页: /ai/`);
console.log(`关系图: /ai/graph/`);
console.log(`图数据: /ai-graph.json`);
console.log(`文章页: ${sampleArticle}`);

if (failures.length > 0) {
  console.error(`\n${failures.length} 项验收失败：${failures.join('、')}`);
  process.exit(1);
}

console.log('\n全部验收通过。');
