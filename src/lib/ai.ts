import { getCollection, type CollectionEntry } from 'astro:content';

export type AiEntry = CollectionEntry<'ai'>;

export interface AiArticle {
  entry: AiEntry;
  chapterDir: string;
  sectionDir: string;
  /** 嵌套文章所属小节目录；直挂文章为空字符串 */
  subsectionDir: string;
  /** 是否直接挂在节下（路径为 <章>/<节>/<篇>.md） */
  direct: boolean;
  /** 文章 URL 的最后一段，取自 frontmatter number 的最后一段 */
  slug: string;
  number: string;
  title: string;
  url: string;
}

export interface AiSubsection {
  dir: string;
  number: number;
  title: string;
  articles: AiArticle[];
  articleCount: number;
  url: string;
}

export interface AiSection {
  dir: string;
  number: number;
  title: string;
  subsections: AiSubsection[];
  /** 该节下的全部文章：先按小节顺序，再接直挂文章 */
  articles: AiArticle[];
  /** 直接挂在节下的文章（不在任何小节目录里） */
  directArticles: AiArticle[];
  articleCount: number;
  subsectionCount: number;
  url: string;
}

export interface AiChapter {
  dir: string;
  number: number;
  title: string;
  sections: AiSection[];
  articles: AiArticle[];
  sectionCount: number;
  subsectionCount: number;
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
 * glob loader 的 filePath 有两种深度：
 * `src/content/ai/05-trending-projects/01/09 unsloth.md`      → 直挂文章
 * `src/content/ai/02-agents/09/03/04 记忆系统.md`             → 嵌套文章
 *
 * 章 / 节 / 小节目录分别取前三段；文章 URL 段取 frontmatter number 的最后一段。
 */
function locate(entry: AiEntry): {
  chapterDir: string;
  sectionDir: string;
  subsectionDir: string;
  direct: boolean;
  slug: string;
} {
  const filePath = (entry.filePath ?? '').replaceAll('\\', '/');
  const markerIndex = filePath.indexOf(CONTENT_MARKER);
  const relative = markerIndex >= 0 ? filePath.slice(markerIndex + CONTENT_MARKER.length) : entry.id;
  const segments = relative.split('/').filter(Boolean);

  const hasPath = segments.length >= 3;
  const direct = hasPath ? segments.length < 4 : typeof entry.data.subsection !== 'number';

  return {
    chapterDir: segments[0] ?? pad(entry.data.chapter),
    sectionDir: segments[1] ?? pad(entry.data.section),
    subsectionDir: direct ? '' : (segments[2] ?? pad(entry.data.subsection ?? 0)),
    direct,
    slug: entry.data.number.split('.').at(-1) ?? '',
  };
}

function buildArticle(entry: AiEntry, dirs: ReturnType<typeof locate>): AiArticle {
  const { chapterDir, sectionDir, subsectionDir, direct, slug } = dirs;
  const url = direct
    ? `/ai/${chapterDir}/${sectionDir}/${slug}/`
    : `/ai/${chapterDir}/${sectionDir}/${subsectionDir}/${slug}/`;

  return {
    entry,
    chapterDir,
    sectionDir,
    subsectionDir,
    direct,
    slug,
    number: entry.data.number,
    title: entry.data.title,
    url,
  };
}

async function buildTree(): Promise<AiChapter[]> {
  const entries = await getCollection('ai');
  const chapterMap = new Map<string, AiEntry[]>();

  for (const entry of entries) {
    const { chapterDir } = locate(entry);
    const bucket = chapterMap.get(chapterDir) ?? [];
    bucket.push(entry);
    chapterMap.set(chapterDir, bucket);
  }

  const result: AiChapter[] = [];

  for (const [chapterDir, chapterEntries] of chapterMap) {
    const sectionMap = new Map<string, AiEntry[]>();

    for (const entry of chapterEntries) {
      const { sectionDir } = locate(entry);
      const bucket = sectionMap.get(sectionDir) ?? [];
      bucket.push(entry);
      sectionMap.set(sectionDir, bucket);
    }

    const sections: AiSection[] = [];

    for (const [sectionDir, sectionEntries] of sectionMap) {
      const located = sectionEntries
        .map((entry) => ({ entry, dirs: locate(entry) }))
        .sort((a, b) => compareNumbers(a.entry.data.number, b.entry.data.number));

      const subsectionMap = new Map<string, typeof located>();
      const directLocated: typeof located = [];

      for (const item of located) {
        if (item.dirs.direct) {
          directLocated.push(item);
          continue;
        }
        const bucket = subsectionMap.get(item.dirs.subsectionDir) ?? [];
        bucket.push(item);
        subsectionMap.set(item.dirs.subsectionDir, bucket);
      }

      const subsections: AiSubsection[] = [];

      for (const [subsectionDir, subsectionEntries] of subsectionMap) {
        const sorted = [...subsectionEntries].sort((a, b) =>
          compareNumbers(a.entry.data.number, b.entry.data.number)
        );
        const articles = sorted.map(({ entry, dirs }) => buildArticle(entry, dirs));

        subsections.push({
          dir: subsectionDir,
          number: sorted[0].entry.data.subsection ?? 0,
          title: sorted[0].entry.data.subsectionTitle ?? '',
          articles,
          articleCount: articles.length,
          url: `/ai/${chapterDir}/${sectionDir}/${subsectionDir}/`,
        });
      }

      subsections.sort((a, b) => a.number - b.number);

      // 小节在前，直挂文章按篇号排在后面。
      const directArticles = directLocated
        .sort((a, b) => compareNumbers(a.entry.data.number, b.entry.data.number))
        .map(({ entry, dirs }) => buildArticle(entry, dirs));
      const articles = [...subsections.flatMap((subsection) => subsection.articles), ...directArticles];
      const first = located[0];

      sections.push({
        dir: sectionDir,
        number: first.entry.data.section,
        title: first.entry.data.sectionTitle,
        subsections,
        articles,
        directArticles,
        articleCount: articles.length,
        subsectionCount: subsections.length,
        url: `/ai/${chapterDir}/${sectionDir}/`,
      });
    }

    sections.sort((a, b) => a.number - b.number);

    const first = chapterEntries[0];
    const articles = sections.flatMap((section) => section.articles);

    result.push({
      dir: chapterDir,
      number: first.data.chapter,
      title: first.data.chapterTitle,
      sections,
      articles,
      sectionCount: sections.length,
      subsectionCount: sections.reduce((total, section) => total + section.subsectionCount, 0),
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
