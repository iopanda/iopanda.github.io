import type { CategorySlug } from '../site.config';
import { categoryByName, categories } from '../site.config';

export type Post = {
  slug: string;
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

function toCategory(raw: string | string[] | boolean | undefined, file: string): CategorySlug {
  const name = typeof raw === 'string' ? raw : '';
  const found = categoryByName.get(name);
  if (!found) {
    throw new Error(
      `[posts] ${file} 的分类「${name}」不存在，可选值：${categories.map((c) => c.name).join(' / ')}`,
    );
  }
  return found.slug;
}

function estimateReadingMinutes(text: string): number {
  const cjk = (text.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const words = text.replace(/[\u4e00-\u9fff]/g, ' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(cjk / 350 + words / 200));
}

const modules = import.meta.glob('./posts/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function buildPosts(): Post[] {
  return Object.entries(modules)
    .map(([path, raw]) => {
      const file = path.split('/').pop() ?? path;
      const slug = file.replace(/\.md$/, '');
      const { data, body } = parseFrontmatter(raw, file);

      const date = typeof data.date === 'string' ? data.date : '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw new Error(`[posts] ${file} 的 date 需要写成 YYYY-MM-DD，当前是「${date}」`);
      }

      return {
        slug,
        title: typeof data.title === 'string' && data.title ? data.title : slug,
        date,
        category: data.category ? toCategory(data.category, file) : FALLBACK_CATEGORY,
        summary: typeof data.summary === 'string' ? data.summary : '',
        tags: Array.isArray(data.tags) ? data.tags : [],
        draft: data.draft === true,
        body,
        readingMinutes: estimateReadingMinutes(body),
      } satisfies Post;
    })
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.title.localeCompare(b.title)));
}

const allPosts = buildPosts();

/** 已发布的文章，按时间倒序 */
export const posts = allPosts.filter((post) => !post.draft);

export const postBySlug = new Map(posts.map((post) => [post.slug, post]));

export function postsByCategory(): Map<CategorySlug, Post[]> {
  const grouped = new Map<CategorySlug, Post[]>(categories.map((c) => [c.slug, [] as Post[]]));
  for (const post of posts) {
    grouped.get(post.category)!.push(post);
  }
  return grouped;
}

export function formatDate(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${year} 年 ${Number(month)} 月 ${Number(day)} 日`;
}
