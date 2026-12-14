import { postMeta } from 'virtual:posts-meta';
import { allStrings, LOCALES, type Locale } from '../i18n';
import { categories, type CategorySlug } from '../site.config';
import { sectionFor } from './sections';
import type { Frontmatter } from './frontmatter';

export type Post = {
  /** 相对 posts/<locale>/ 的路径，例如 models/foundations/01 */
  id: string;
  /** id 拆成段，最后一段是 slug */
  path: string[];
  /** 文件名，例如 01 或 rag-vs-finetune */
  slug: string;
  /** 这篇正文实际使用的语言（缺翻译时会回落到中文） */
  locale: Locale;
  /** 当前语言下是否有对应译文 */
  translated: boolean;
  title: string;
  /** ISO 日期，例如 2026-11-02 */
  date: string;
  category: CategorySlug;
  summary: string;
  tags: string[];
  /** 文章里提炼出的关键词，比 tags 更贴近正文 */
  keywords: string[];
  draft: boolean;
  readingMinutes: number;
};

const FALLBACK_CATEGORY: CategorySlug = 'musings';

/** frontmatter 里可以写 slug（ai-basics），也可以写任一语言下的分类名 */
const categoryLookup = new Map<string, CategorySlug>();
for (const slug of categories) categoryLookup.set(slug, slug);
for (const locale of LOCALES) {
  for (const slug of categories) categoryLookup.set(allStrings[locale].categories[slug].name, slug);
}

function toCategory(raw: string | string[] | boolean | undefined, file: string): CategorySlug {
  const name = typeof raw === 'string' ? raw : '';
  const found = categoryLookup.get(name.trim());
  if (!found) {
    throw new Error(
      `[posts] ${file} 的分类「${name}」不存在，可选值：${categories.join(' / ')}`,
    );
  }
  return found;
}

/** key 形如 zh/models/foundations/01，语言从第一段读 */
function buildOne(key: string): Post {
  const segments = key.split('/');
  const locale = (segments[0] === 'en' ? 'en' : 'zh') as Locale;
  const path = segments.slice(1);
  const slug = path[path.length - 1] ?? '';
  const entry = postMeta[key];
  if (!entry) throw new Error(`[posts] 缺少构建期元数据：${key}`);

  const data = entry.data as Frontmatter;
  const date = typeof data.date === 'string' ? data.date : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`[posts] ${locale}/${path.join('/')} 的 date 需要写成 YYYY-MM-DD，当前是「${date}」`);
  }

  return {
    id: path.join('/'),
    path,
    slug,
    locale,
    translated: true,
    title: typeof data.title === 'string' && data.title ? data.title : slug,
    date,
    category: data.category ? toCategory(data.category, `${locale}/${path.join('/')}`) : FALLBACK_CATEGORY,
    summary: typeof data.summary === 'string' ? data.summary : '',
    tags: Array.isArray(data.tags) ? data.tags : [],
    keywords: Array.isArray(data.keywords) ? data.keywords : [],
    draft: data.draft === true,
    readingMinutes: entry.readingMinutes,
  };
}

const collator = new Intl.Collator('en');

function sortPosts(a: Post, b: Post): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return collator.compare(a.id, b.id);
}

/** 栏目内的文章按路径（01、02…）排，不按日期 */
function sortInSection(a: Post, b: Post): number {
  return collator.compare(a.id, b.id);
}

const rawPosts: Record<Locale, Map<string, Post>> = {
  zh: new Map(),
  en: new Map(),
};

for (const key of Object.keys(postMeta)) {
  const post = buildOne(key);
  const bucket = rawPosts[post.locale];
  if (bucket.has(post.id)) {
    throw new Error(`[posts] ${post.locale} 下有两篇同路径的文章：${post.id}.md`);
  }
  bucket.set(post.id, post);
}

/**
 * 某一语言的已发布文章。英文站优先用译文；
 * 还没翻译的文章回落到中文原稿，并标记 translated: false，页面会给出提示。
 */
function collect(locale: Locale): Post[] {
  const own = [...rawPosts[locale].values()].filter((post) => !post.draft);
  if (locale === 'zh') return own.sort(sortPosts);

  const untranslated = [...rawPosts.zh.values()]
    .filter((post) => !post.draft && !rawPosts.en.has(post.id))
    .map((post) => ({ ...post, locale, translated: false }));

  return [...own, ...untranslated].sort(sortPosts);
}

const published: Record<Locale, Post[]> = { zh: collect('zh'), en: collect('en') };
const indexes: Record<Locale, Map<string, Post>> = {
  zh: new Map(published.zh.map((post) => [post.id, post])),
  en: new Map(published.en.map((post) => [post.id, post])),
};

export function postsFor(locale: Locale): Post[] {
  return published[locale];
}

/** 兼容默认语言的中文列表（首屏首页用） */
export const posts = published.zh;

/** 兼容旧的 /blog/<slug>：单段路径直接按 slug 找 */
export function postFor(locale: Locale, slug: string | undefined): Post | undefined {
  return slug ? indexes[locale].get(slug) : undefined;
}

/** 按完整路径找文章，例如 ['models', 'foundations', '01'] */
export function postByPath(locale: Locale, path: string[]): Post | undefined {
  if (path.length === 0) return undefined;
  return indexes[locale].get(path.join('/'));
}

/** 某个栏目下（不含更深层子栏目）的文章，按编号排序 */
export function postsUnder(locale: Locale, sectionPath: string[]): Post[] {
  return published[locale]
    .filter(
      (post) =>
        post.path.length === sectionPath.length + 2 &&
        sectionPath.every((seg, index) => post.path[index + 1] === seg),
    )
    .sort(sortInSection);
}

/**
 * 「上一篇/下一篇」的阅读顺序：按书的结构走，而不是按日期。
 * ai-basics 用栏目编号（01.02.03）+ 文章编号（01、02…）拼出的键；
 * 其他分类没有编号，按日期从早到晚。
 */
function readingKey(post: Post): number[] {
  if (post.category !== 'ai-basics') {
    const day = Number(post.date.replaceAll('-', ''));
    return [categories.indexOf(post.category), day, 0];
  }
  const sections = post.path.slice(1, -1);
  const key: number[] = [categories.indexOf(post.category)];
  for (let depth = 1; depth <= sections.length; depth += 1) {
    const number = sectionFor(sections.slice(0, depth))?.number ?? '';
    const part = Number(number.split('.').pop());
    key.push(Number.isFinite(part) ? part : 9999);
  }
  const slugNumber = Number(post.slug);
  key.push(Number.isFinite(slugNumber) && /^\d+$/.test(post.slug) ? slugNumber : 9999);
  return key;
}

const readingOrders: Record<Locale, Post[]> = {
  zh: [...published.zh].sort(compareReading),
  en: [...published.en].sort(compareReading),
};

function compareReading(a: Post, b: Post): number {
  const left = readingKey(a);
  const right = readingKey(b);
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    const diff = (left[index] ?? -1) - (right[index] ?? -1);
    if (diff !== 0) return diff;
  }
  return collator.compare(a.id, b.id);
}

/** 「上一篇/下一篇」用的顺序：01 → 02 → …，栏目之间按栏目编号接续 */
export function readingOrder(locale: Locale): Post[] {
  return readingOrders[locale];
}

export function postsByCategory(locale: Locale): Map<CategorySlug, Post[]> {
  const grouped = new Map<CategorySlug, Post[]>(categories.map((slug) => [slug, [] as Post[]]));
  for (const post of published[locale]) grouped.get(post.category)!.push(post);
  return grouped;
}
