import { parseFrontmatter } from './frontmatter';
import type { Locale } from '../i18n';

/** 每篇正文单独一个动态 chunk：列表页不必为 400 多篇文章付下载代价 */
const loaders = import.meta.glob('./posts/*/**/*.md', {
  query: '?raw',
  import: 'default',
}) as Record<string, () => Promise<string>>;

export async function loadBody(locale: Locale, id: string): Promise<string> {
  const key = `./posts/${locale}/${id}.md`;
  const loader = loaders[key] ?? loaders[`./posts/zh/${id}.md`];
  if (!loader) throw new Error(`[posts] 找不到正文：${key}`);
  const raw = await loader();
  return parseFrontmatter(raw, key).body;
}
