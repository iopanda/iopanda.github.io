import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getAiChapters, type AiArticle } from './ai';

/**
 * 构建期把 510 篇 AI 笔记正文里的站内链接抽成一张有向图。
 * 保留文章级链接：嵌套文章 `/ai/<章>/<节>/<小节>/<文章>/`，
 * 直挂文章 `/ai/<章>/<节>/<文章>/`；节级链接直接忽略。
 */

export interface AiGraphNode {
  /** 去掉 `/ai/` 前缀与末尾斜杠的文章路径，例如 `03-frameworks/02/01/05` 或 `05-trending-projects/01/09` */
  id: string;
  /** 文章编号，例如 `03.02.01.05` */
  n: string;
  /** 标题 */
  t: string;
  /** 章号 */
  c: number;
  /** 节号 */
  s: number;
  /** 小节号 */
  sub: number;
  /** 文章地址 */
  href: string;
  /** 入度 + 出度 */
  deg: number;
}

export interface AiGraphChapter {
  n: number;
  id: string;
  title: string;
  count: number;
}

export interface AiGraphStats {
  nodes: number;
  edges: number;
  orphans: number;
  /** 正文中出现的文章级链接总数（去重前） */
  articleLinks: number;
  /** 重复链接数量（同一篇文章多次引用同一目标） */
  duplicateLinks: number;
  /** 指向节 / 小节等非文章页的链接数量 */
  nonArticleLinks: number;
  /** 指向不存在文章的链接数量 */
  unresolvedLinks: number;
}

export interface AiGraphData {
  chapters: AiGraphChapter[];
  nodes: AiGraphNode[];
  /** [sourceIndex, targetIndex] */
  edges: Array<[number, number]>;
  stats: AiGraphStats;
}

/** 直挂文章三段、嵌套文章四段（不含 `/ai/` 前缀）。 */
const ARTICLE_PATH = /^\/ai\/([^/]+)\/([^/]+)\/([^/]+)(?:\/([^/]+))?\/?$/;

/** 去掉 hash / query、解码百分号，并校验是不是文章路径。 */
function canonicalArticlePath(raw: string): string | null {
  let value = raw.split('#')[0].split('?')[0];
  try {
    value = decodeURIComponent(value);
  } catch {
    // 保留原值，下面按路径规则判断
  }
  const match = ARTICLE_PATH.exec(value);
  if (!match) return null;
  return match[4]
    ? `/ai/${match[1]}/${match[2]}/${match[3]}/${match[4]}/`
    : `/ai/${match[1]}/${match[2]}/${match[3]}/`;
}

/** 代码块里的示例链接不应该算作双链。 */
function stripCode(source: string): string {
  return source
    .replace(/```[\s\S]*?```/g, '')
    .replace(/~~~[\s\S]*?~~~/g, '')
    .replace(/`[^`\n]*`/g, '');
}

function extractLinks(body: string): { articleLinks: string[]; nonArticleLinks: number } {
  const source = stripCode(body);
  const pattern = /(!?)\[[^\]]*\]\(\s*<?(\/ai\/[^)\s>]+)/g;
  const articleLinks: string[] = [];
  let nonArticleLinks = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(source)) !== null) {
    // `![alt](/ai/...)` 是图片，不是双链
    if (match[1] === '!') continue;
    const canonical = canonicalArticlePath(match[2]);
    if (canonical) articleLinks.push(canonical);
    else nonArticleLinks += 1;
  }

  return { articleLinks, nonArticleLinks };
}

async function readArticleBody(article: AiArticle): Promise<string> {
  if (typeof article.entry.body === 'string') return article.entry.body;
  const filePath = article.entry.filePath;
  if (!filePath) return '';
  try {
    return await readFile(path.resolve(process.cwd(), filePath), 'utf8');
  } catch {
    return '';
  }
}

async function buildGraph(): Promise<AiGraphData> {
  const chapters = await getAiChapters();
  const articles: Array<{ article: AiArticle; chapterNumber: number }> = [];

  for (const chapter of chapters) {
    for (const article of chapter.articles) {
      articles.push({ article, chapterNumber: chapter.number });
    }
  }

  const nodes: AiGraphNode[] = articles.map(({ article, chapterNumber }) => {
    const id = article.url.replace(/^\/ai\//, '').replace(/\/$/, '');
    return {
      id,
      n: article.number,
      t: article.title,
      c: chapterNumber,
      s: article.entry.data.section,
      sub: article.entry.data.subsection ?? 0,
      href: article.url,
      deg: 0,
    };
  });

  const indexByHref = new Map<string, number>();
  nodes.forEach((node, index) => indexByHref.set(node.href, index));

  // 三段的节 URL 会被正文链接规则匹配到，但它们不是文章，单独归类。
  const nonArticleHrefs = new Set<string>();
  for (const chapter of chapters) {
    for (const section of chapter.sections) {
      nonArticleHrefs.add(section.url);
      for (const subsection of section.subsections) nonArticleHrefs.add(subsection.url);
    }
  }

  const edgeKeys = new Set<string>();
  const edges: Array<[number, number]> = [];
  let articleLinks = 0;
  let duplicateLinks = 0;
  let nonArticleLinks = 0;
  let unresolvedLinks = 0;

  const bodies = await Promise.all(articles.map(({ article }) => readArticleBody(article)));

  bodies.forEach((body, sourceIndex) => {
    const extracted = extractLinks(body);
    articleLinks += extracted.articleLinks.length;
    nonArticleLinks += extracted.nonArticleLinks;

    for (const href of extracted.articleLinks) {
      const targetIndex = indexByHref.get(href);
      if (targetIndex === undefined) {
        if (nonArticleHrefs.has(href)) nonArticleLinks += 1;
        else unresolvedLinks += 1;
        continue;
      }
      if (targetIndex === sourceIndex) continue;

      const key = `${sourceIndex}:${targetIndex}`;
      if (edgeKeys.has(key)) {
        duplicateLinks += 1;
        continue;
      }
      edgeKeys.add(key);
      edges.push([sourceIndex, targetIndex]);
    }
  });

  for (const [source, target] of edges) {
    nodes[source].deg += 1;
    nodes[target].deg += 1;
  }

  const orphans = nodes.reduce((count, node) => count + (node.deg === 0 ? 1 : 0), 0);

  return {
    chapters: chapters.map((chapter) => ({
      n: chapter.number,
      id: chapter.dir,
      title: chapter.title,
      count: chapter.articleCount,
    })),
    nodes,
    edges,
    stats: {
      nodes: nodes.length,
      edges: edges.length,
      orphans,
      articleLinks,
      duplicateLinks,
      nonArticleLinks,
      unresolvedLinks,
    },
  };
}

let graphPromise: Promise<AiGraphData> | undefined;

export function getAiGraph(): Promise<AiGraphData> {
  graphPromise ??= buildGraph();
  return graphPromise;
}
