import { allStrings, LOCALES, type Locale } from '../i18n';
import { categories, type CategorySlug } from '../site.config';

export type Post = {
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
  draft: boolean;
  body: string;
  readingMinutes: number;
};

type Frontmatter = Record<string, string | string[] | boolean>;

const FALLBACK_CATEGORY: CategorySlug = 'musings';

/**
 * 极简 frontmatter 解析：只支持本站用到的子集
 *   key: value
 *   key: [a, b, c]
 *   key:
 *     - a
 *     - b
 * 不引第三方 YAML 库，避免把 Node 端依赖带进浏览器包。
 */
function parseFrontmatter(raw: string, file: string): { data: Frontmatter; body: string } {
  if (!raw.startsWith('---')) {
    throw new Error(`[posts] ${file} 缺少 frontmatter，请以 --- 开头`);
  }
  const end = raw.indexOf('\n---', 3);
  if (end === -1) {
    throw new Error(`[posts] ${file} 的 frontmatter 没有闭合的 ---`);
  }

  const head = raw.slice(3, end).trim();
  const body = raw.slice(end + 4).replace(/^\n+/, '');
  const data: Frontmatter = {};
  let pendingListKey: string | null = null;

  for (const line of head.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;

    const listItem = /^\s*-\s+(.*)$/.exec(line);
    if (listItem && pendingListKey) {
      const current = data[pendingListKey];
      const value = unquote(listItem[1] ?? '');
      data[pendingListKey] = Array.isArray(current) ? [...current, value] : [value];
      continue;
    }

    const pair = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line);
    if (!pair) {
      throw new Error(`[posts] ${file} 的 frontmatter 有无法解析的行：${line}`);
    }
    const key = pair[1]!;
    const rawValue = (pair[2] ?? '').trim();

    if (rawValue === '') {
      pendingListKey = key;
      data[key] = [];
      continue;
    }
    pendingListKey = null;

    if (rawValue.startsWith('[') && rawValue.endsWith(']')) {
      data[key] = rawValue
        .slice(1, -1)
        .split(',')
        .map((item) => unquote(item.trim()))
        .filter(Boolean);
    } else if (rawValue === 'true' || rawValue === 'false') {
      data[key] = rawValue === 'true';
    } else {
      data[key] = unquote(rawValue);
    }
  }

  return { data, body };
}

function unquote(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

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

function estimateReadingMinutes(text: string): number {
  const cjk = (text.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const words = text.replace(/[\u4e00-\u9fff]/g, ' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(cjk / 350 + words / 200));
}

const modules = import.meta.glob('./posts/*/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function buildOne(path: string, raw: string, locale: Locale): Post {
  const file = path.split('/').pop() ?? path;
  const slug = file.replace(/\.md$/, '');
  const { data, body } = parseFrontmatter(raw, `${locale}/${file}`);

  const date = typeof data.date === 'string' ? data.date : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`[posts] ${locale}/${file} 的 date 需要写成 YYYY-MM-DD，当前是「${date}」`);
  }

  return {
    slug,
    locale,
    translated: true,
    title: typeof data.title === 'string' && data.title ? data.title : slug,
    date,
    category: data.category ? toCategory(data.category, `${locale}/${file}`) : FALLBACK_CATEGORY,
    summary: typeof data.summary === 'string' ? data.summary : '',
    tags: Array.isArray(data.tags) ? data.tags : [],
    draft: data.draft === true,
    body,
    readingMinutes: estimateReadingMinutes(body),
  };
}

/** 目录结构是 posts/<locale>/<slug>.md，语言从路径里读 */
function localeOfModule(path: string): Locale {
  return path.includes('/posts/en/') ? 'en' : 'zh';
}

function sortPosts(a: Post, b: Post): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return a.slug.localeCompare(b.slug);
}

const rawPosts: Record<Locale, Map<string, Post>> = {
  zh: new Map(),
  en: new Map(),
};

for (const [path, raw] of Object.entries(modules)) {
  const locale = localeOfModule(path);
  const post = buildOne(path, raw, locale);
  const bucket = rawPosts[locale];
  if (bucket.has(post.slug)) {
    throw new Error(`[posts] ${locale} 下有两篇同名的 ${post.slug}.md`);
  }
  bucket.set(post.slug, post);
}

/**
 * 某一语言的已发布文章。英文站优先用译文；
 * 还没翻译的文章回落到中文原稿，并标记 translated: false，页面会给出提示。
 */
function collect(locale: Locale): Post[] {
  const own = [...rawPosts[locale].values()].filter((post) => !post.draft);
  if (locale === 'zh') return own.sort(sortPosts);

  const untranslated = [...rawPosts.zh.values()]
    .filter((post) => !post.draft && !rawPosts.en.has(post.slug))
    .map((post) => ({ ...post, locale, translated: false }));

  return [...own, ...untranslated].sort(sortPosts);
}

const published: Record<Locale, Post[]> = { zh: collect('zh'), en: collect('en') };
const indexes: Record<Locale, Map<string, Post>> = {
  zh: new Map(published.zh.map((post) => [post.slug, post])),
  en: new Map(published.en.map((post) => [post.slug, post])),
};

export function postsFor(locale: Locale): Post[] {
  return published[locale];
}

/** 兼容默认语言的中文列表（首屏首页用） */
export const posts = published.zh;

export function postFor(locale: Locale, slug: string | undefined): Post | undefined {
  return slug ? indexes[locale].get(slug) : undefined;
}

export function postsByCategory(locale: Locale): Map<CategorySlug, Post[]> {
  const grouped = new Map<CategorySlug, Post[]>(categories.map((slug) => [slug, [] as Post[]]));
  for (const post of published[locale]) grouped.get(post.category)!.push(post);
  return grouped;
}
