/**
 * 从 Markdown 里抽出 h2 / h3，给文章右侧的目录用。
 *
 * 只做本站需要的那点解析：跳过代码块，去掉行内标记，
 * 标题 id 用同一套 slugify 规则生成，保证目录与正文对得上。
 */

export type TocItem = {
  id: string;
  text: string;
  level: 2 | 3;
};

/** 去掉 `code`、**粗体**、[链接](url)、图片与内联 HTML，只留文字 */
function stripInline(text: string): string {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/<[^>]+>/g, '')
    .trim();
}

/** 中文标题也保留：只把空白和标点换成连字符 */
export function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .trim()
    .replace(/\s+/g, '-');
  return base || 'section';
}

export function collectHeadings(markdown: string): TocItem[] {
  const items: TocItem[] = [];
  const seen = new Map<string, number>();
  let fence: string | null = null;

  for (const line of markdown.split(/\r?\n/)) {
    const fenceHit = /^\s*(```|~~~)/.exec(line);
    if (fenceHit) {
      fence = fence ? null : fenceHit[1]!;
      continue;
    }
    if (fence) continue;

    const match = /^(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!match) continue;

    const text = stripInline(match[2] ?? '');
    if (!text) continue;

    let id = slugify(text);
    const count = seen.get(id) ?? 0;
    seen.set(id, count + 1);
    if (count > 0) id = `${id}-${count + 1}`;

    items.push({ id, text, level: match[1]!.length as 2 | 3 });
  }

  return items;
}
