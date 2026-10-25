#!/usr/bin/env node
/**
 * AI 专栏构建验收脚本：一次跑完 build、页面计数、断链、样例渲染、依赖与首页检查。
 * 用法：node scripts/verify-ai-build.mjs
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const dist = path.join(root, 'dist');
let failures = 0;

function report(label, ok, detail = '') {
  const mark = ok ? 'PASS' : 'FAIL';
  if (!ok) failures += 1;
  console.log(`[${mark}] ${label}${detail ? ` — ${detail}` : ''}`);
}

async function walk(dir) {
  const out = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

async function isFile(file) {
  try {
    return (await fs.stat(file)).isFile();
  } catch {
    return false;
  }
}

// ---------- 1. build ----------
console.log('Running npm run build ...');
const build = spawnSync('npm', ['run', 'build'], {
  cwd: root,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
});
report('1. npm run build', build.status === 0, `exit code ${build.status}`);
if (build.status !== 0) {
  console.error(build.stdout);
  console.error(build.stderr);
  process.exit(1);
}

// ---------- 2. page counts ----------
const allHtml = (await walk(dist)).filter((file) => file.endsWith('.html'));
const aiRoot = path.join(dist, 'ai');
const aiHtml = allHtml.filter((file) => file.startsWith(`${aiRoot}${path.sep}`));

const buckets = { home: 0, chapter: 0, section: 0, article: 0, other: [] };
for (const file of aiHtml) {
  const rel = path.relative(aiRoot, file).split(path.sep);
  if (rel.length === 1 && rel[0] === 'index.html') buckets.home += 1;
  else if (rel.length === 2 && rel[1] === 'index.html') buckets.chapter += 1;
  else if (rel.length === 3 && rel[2] === 'index.html') buckets.section += 1;
  else if (rel.length === 4 && rel[3] === 'index.html') buckets.article += 1;
  else buckets.other.push(file);
}

report(
  '2. AI 页面数量（首页/章/节/文章）',
  buckets.home === 1 &&
    buckets.chapter === 5 &&
    buckets.section === 33 &&
    buckets.article === 510 &&
    buckets.other.length === 0,
  `${buckets.home} + ${buckets.chapter} + ${buckets.section} + ${buckets.article} = ${
    buckets.home + buckets.chapter + buckets.section + buckets.article
  }；额外文件 ${buckets.other.length}`
);
report('2b. 全站 HTML 总数', allHtml.length === 552, `${allHtml.length} 个 HTML（549 AI + 首页/about/404）`);

// ---------- 3. internal link check ----------
const attrRe = /\b(?:href|src)="([^"]*)"/g;
const broken = new Map();
let checkedLinks = 0;

function internalPath(raw) {
  let value = raw.trim().replaceAll('&amp;', '&');
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  const withoutHashOrQuery = value.split('#')[0].split('?')[0];
  if (!withoutHashOrQuery) return null;
  try {
    return decodeURIComponent(withoutHashOrQuery);
  } catch {
    return withoutHashOrQuery;
  }
}

async function targetExists(urlPath) {
  const rel = urlPath.replace(/^\/+/, '');
  const abs = path.join(dist, rel);
  if (urlPath.endsWith('/')) return isFile(path.join(abs, 'index.html'));
  if (await isFile(abs)) return true;
  return isFile(path.join(abs, 'index.html'));
}

for (const file of allHtml) {
  const html = await fs.readFile(file, 'utf8');
  for (const match of html.matchAll(attrRe)) {
    const urlPath = internalPath(match[1]);
    if (!urlPath) continue;
    checkedLinks += 1;
    if (!(await targetExists(urlPath))) {
      const page = `/${path.relative(dist, file).split(path.sep).join('/')}`;
      const entry = broken.get(urlPath) ?? [];
      entry.push(page);
      broken.set(urlPath, entry);
    }
  }
}

if (broken.size > 0) {
  for (const [urlPath, pages] of broken) {
    console.log(`  broken: ${urlPath} ← ${[...new Set(pages)].slice(0, 5).join(', ')}`);
  }
}
report('3. 站内 href/src 断链', broken.size === 0, `检查 ${checkedLinks} 个站内引用，断链 ${broken.size} 个`);

// ---------- 4. sample article rendering ----------
const manifest = JSON.parse(await fs.readFile(path.join(root, 'src/data/ai-manifest.json'), 'utf8'));
const candidates = [];
for (const chapter of manifest.chapters) {
  for (const section of chapter.sections) {
    for (const article of section.articles) {
      const source = await fs.readFile(path.join(root, article.path), 'utf8');
      const body = source.split(/^---\s*$/m).slice(2).join('---');
      const hasTable = /^\s*\|.+\|\s*$/m.test(body) && /^\s*\|?[\s:|-]+\|[\s:|-]*$/m.test(body);
      const hasCode = /^```/m.test(body);
      if (hasTable || hasCode) {
        candidates.push({ chapter: chapter.slug, article, hasTable, hasCode });
      }
    }
  }
}

// 先确保至少有一篇真正包含代码块，再补齐不同章；同时优先选表格+代码都有的文章。
const picked = [];
const codeCandidate = candidates
  .filter((candidate) => candidate.hasCode && candidate.hasTable)
  .sort((a, b) => Number(b.hasCode) - Number(a.hasCode))[0];
if (codeCandidate) picked.push(codeCandidate);
for (const candidate of candidates) {
  if (picked.length === 3) break;
  if (!picked.some((item) => item.chapter === candidate.chapter)) picked.push(candidate);
}

if (picked.length < 3) {
  report('4. 抽查三篇不同章的文章页', false, `只找到 ${picked.length} 个候选章`);
} else {
  let allOk = true;
  for (const item of picked) {
    const htmlPath = path.join(dist, item.article.url.replace(/^\/+/, ''), 'index.html');
    const html = await fs.readFile(htmlPath, 'utf8').catch(() => '');
    const escapedTitle = item.article.title
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
    const titleFound = html.includes(item.article.title) || html.includes(escapedTitle);
    const tableFound = !item.hasTable || html.includes('<table');
    const preFound = !item.hasCode || html.includes('<pre');
    const ok = html.length > 0 && titleFound && tableFound && preFound;
    allOk &&= ok;
    const tableCount = (html.match(/<table/g) ?? []).length;
    const preCount = (html.match(/<pre/g) ?? []).length;
    console.log(
      `  sample ${item.article.number} ${item.article.url} — 标题:${titleFound} 原文表格:${item.hasTable} 表格标签:${tableCount} 原文代码:${item.hasCode} pre标签:${preCount}`
    );
  }
  report('4. 抽查三篇不同章的文章页', allOk, picked.map((item) => item.chapter).join(', '));
}

// ---------- 5. dependencies ----------
const pkg = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
const deps = Object.keys(pkg.dependencies ?? {});
report(
  '5. dependencies 只有 astro',
  deps.length === 1 && deps[0] === 'astro',
  deps.join(', ')
);

// ---------- 6. existing pages ----------
const existing = ['index.html', 'about/index.html', '404.html'];
const missingExisting = [];
for (const rel of existing) {
  if (!(await isFile(path.join(dist, rel)))) missingExisting.push(rel);
}
report('6. 原有首页/about/404 仍在', missingExisting.length === 0, missingExisting.join(', ') || existing.join(', '));

// ---------- 7. /ai/ chapter names ----------
const aiHome = await fs.readFile(path.join(dist, 'ai/index.html'), 'utf8');
const chapterNames = manifest.chapters.map((chapter) => chapter.title);
const missingChapters = chapterNames.filter((name) => !aiHome.includes(name));
report(
  '7. /ai/ 首页包含 5 个章名',
  chapterNames.length === 5 && missingChapters.length === 0,
  chapterNames.join(', ')
);

console.log('');
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
