import { getCollection, type CollectionEntry } from 'astro:content';

export type AiEntry = CollectionEntry<'ai'>;

export interface AiArticle {
  entry: AiEntry;
  chapterDir: string;
  sectionDir: string;
  /** 文章 URL 的最后一段，取自 frontmatter number 的最后一段 */
  slug: string;
  number: string;
  title: string;
  url: string;
}

export interface AiSection {
  dir: string;
  number: number;
  title: string;
  articles: AiArticle[];
  articleCount: number;
  url: string;
}

export interface AiChapter {
  dir: string;
  number: number;
  title: string;
  sections: AiSection[];
  articles: AiArticle[];
  sectionCount: number;
  articleCount: number;
  url: string;
}

const CONTENT_MARKER = 'src/content/ai/';

function compareNumbers(a: string, b: string): number {
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  const length = Math.max(left.length, right.length);

  for (let index = 0; index < length; index += 1) {
    const delta = (left[index] ?? 0) - (right[index] ?? 0);
    if (delta !== 0) return delta;
  }

  return 0;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * glob loader 的 filePath 形如 `src/content/ai/03-frameworks/02/05 标题.md`。
 * 章目录取第一段，节目录取第二段；文章 URL 段取 frontmatter number 的最后一段。
 */
function locate(entry: AiEntry): {
  chapterDir: string;
  sectionDir: string;
  slug: string;
} {
  const filePath = (entry.filePath ?? '').replaceAll('\\', '/');
  const markerIndex = filePath.indexOf(CONTENT_MARKER);
  const relative = markerIndex >= 0 ? filePath.slice(markerIndex + CONTENT_MARKER.length) : entry.id;
  const segments = relative.split('/').filter(Boolean);

  return {
    chapterDir: segments[0] ?? pad(entry.data.chapter),
    sectionDir: segments[1] ?? pad(entry.data.section),
    slug: entry.data.number.split('.').at(-1) ?? '',
  };
}

async function buildTree(): Promise<AiChapter[]> {
  const entries = await getCollection('ai');
  const chapters = new Map<string, { entries: AiEntry[] }>();

  for (const entry of entries) {
    const { chapterDir } = locate(entry);
    const group = chapters.get(chapterDir) ?? { entries: [] };
    group.entries.push(entry);
    chapters.set(chapterDir, group);
  }

  const result: AiChapter[] = [];

  for (const [chapterDir, group] of chapters) {
    const sectionMap = new Map<string, AiEntry[]>();

    for (const entry of group.entries) {
      const { sectionDir } = locate(entry);
      const bucket = sectionMap.get(sectionDir) ?? [];
      bucket.push(entry);
      sectionMap.set(sectionDir, bucket);
    }

    const sections: AiSection[] = [];

    for (const [sectionDir, sectionEntries] of sectionMap) {
      const sorted = [...sectionEntries].sort((a, b) => compareNumbers(a.data.number, b.data.number));
      const articles: AiArticle[] = sorted.map((entry) => {
        const { slug } = locate(entry);
        return {
          entry,
          chapterDir,
          sectionDir,
          slug,
          number: entry.data.number,
          title: entry.data.title,
          url: `/ai/${chapterDir}/${sectionDir}/${slug}/`,
        };
      });

      sections.push({
        dir: sectionDir,
        number: sorted[0].data.section,
        title: sorted[0].data.sectionTitle,
        articles,
        articleCount: articles.length,
        url: `/ai/${chapterDir}/${sectionDir}/`,
      });
    }

    sections.sort((a, b) => a.number - b.number);

    const first = group.entries[0];
    const articles = sections.flatMap((section) => section.articles);

    result.push({
      dir: chapterDir,
      number: first.data.chapter,
      title: first.data.chapterTitle,
      sections,
      articles,
      sectionCount: sections.length,
      articleCount: articles.length,
      url: `/ai/${chapterDir}/`,
    });
  }

  result.sort((a, b) => a.number - b.number);
  return result;
}

let treePromise: Promise<AiChapter[]> | undefined;

/** 构建期只读取一次内容集合，所有页面复用同一棵树。 */
export function getAiChapters(): Promise<AiChapter[]> {
  treePromise ??= buildTree();
  return treePromise;
}

export function flattenArticles(chapters: AiChapter[]): AiArticle[] {
  return chapters.flatMap((chapter) => chapter.articles);
}

export function getNeighbors(chapters: AiChapter[], article: AiArticle): {
  previous?: AiArticle;
  next?: AiArticle;
} {
  const articles = flattenArticles(chapters);
  const index = articles.findIndex((item) => item.url === article.url);

  if (index === -1) return {};

  return {
    previous: index > 0 ? articles[index - 1] : undefined,
    next: index < articles.length - 1 ? articles[index + 1] : undefined,
  };
}
