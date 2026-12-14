export type Frontmatter = Record<string, string | string[] | boolean>;

/**
 * 极简 frontmatter 解析：只支持本站用到的子集
 *   key: value
 *   key: [a, b, c]
 *   key:
 *     - a
 *     - b
 * 不引第三方 YAML 库，避免把 Node 端依赖带进浏览器包。
 * 构建期由 vite 插件调用（生成元数据），运行时由 bodies.ts 回收正文。
 */
export function parseFrontmatter(raw: string, file: string): { data: Frontmatter; body: string } {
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

export function unquote(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

export function estimateReadingMinutes(text: string): number {
  const cjk = (text.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const words = text.replace(/[\u4e00-\u9fff]/g, ' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(cjk / 350 + words / 200));
}
