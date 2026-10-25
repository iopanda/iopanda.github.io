/**
 * 本地 Obsidian 语法插件（remark / Sätteri mdast 风格）。
 *
 * Astro 7 默认使用 Sätteri 作为 Markdown 处理器；它的 mdast 插件接口与
 * remark 插件操作的是同一棵 mdast 树。这里同时提供：
 *   - `remarkObsidian`：供 Sätteri 的 `mdastPlugins` 使用的访问器对象；
 *   - `remarkObsidianUnified()`：供标准 unified/remark 管线使用的工厂函数。
 *
 * 支持：
 *   - `> [!note] 标题` / tip / warning / danger / quote / example / important …
 *   - `==高亮==` → `<mark>`
 *
 * 不依赖任何额外 npm 包。
 */

const CALLOUT_LINE = /^\[!([A-Za-z][A-Za-z0-9_-]*)\]([+-]?)[ \t]*(.*)$/;

/**
 * 原始笔记里偶尔把「文件:行号」写成了 Markdown 链接目标，例如
 * `[...](skills_config.rs:20-47)`。这类目标不是站点路由，绝不能生成
 * 一个指向不存在文件的 href；改写为普通文本并保留可见的源码引用。
 */
const SOURCE_REFERENCE =
  /^[^/\\\s]+\.(?:rs|py|js|jsx|ts|tsx|go|java|kt|c|cc|cpp|h|hpp|cs|rb|php|swift|sh|bash|zsh|md|toml|ya?ml|json|html|css):\d+(?:-\d+)?$/i;

const CALLOUT_ALIASES = {
  note: 'note',
  info: 'note',
  abstract: 'note',
  summary: 'note',
  tldr: 'note',
  tip: 'tip',
  hint: 'tip',
  success: 'tip',
  check: 'tip',
  done: 'tip',
  question: 'question',
  help: 'question',
  faq: 'question',
  warning: 'warning',
  caution: 'warning',
  attention: 'warning',
  danger: 'danger',
  error: 'danger',
  failure: 'danger',
  fail: 'danger',
  missing: 'danger',
  bug: 'danger',
  quote: 'quote',
  cite: 'quote',
  example: 'example',
  important: 'important',
  todo: 'todo',
};

const DEFAULT_TITLES = {
  note: '笔记',
  tip: '提示',
  question: '问题',
  warning: '注意',
  danger: '警告',
  quote: '引用',
  example: '示例',
  important: '重要',
  todo: '待办',
};

function normalizeType(raw) {
  const key = String(raw ?? '').toLowerCase();
  return CALLOUT_ALIASES[key] ?? CALLOUT_ALIASES.note;
}

function calloutData(type) {
  return {
    hName: 'div',
    hProperties: {
      className: ['callout', `callout--${type}`],
      'data-callout': type,
    },
  };
}

/** 在 Sätteri 的 mdast 访问器里就地改写 callout 块。 */
function transformBlockquote(node, ctx) {
  const children = node.children;
  if (!Array.isArray(children) || children.length === 0) return;

  const first = children[0];
  if (!first || first.type !== 'paragraph') return;
  if (!Array.isArray(first.children) || first.children.length === 0) return;

  const leading = first.children[0];
  if (!leading || leading.type !== 'text') return;

  const lines = leading.value.split('\n');
  const match = CALLOUT_LINE.exec(lines[0].trim());
  if (!match) return;

  const type = normalizeType(match[1]);
  const title = match[3].trim() || DEFAULT_TITLES[type] || 'Note';
  const rest = lines.slice(1).join('\n');

  // 去掉首行的 [!type] 标记；行尾若还有正文，留在原段落继续当正文。
  if (rest.trim()) {
    ctx.setProperty(leading, 'value', rest);
  } else if (first.children.length > 1) {
    ctx.removeChildAt(first, 0);
  } else {
    ctx.removeChildAt(node, 0);
  }

  ctx.setProperty(node, 'data', calloutData(type));
  ctx.prependChild(node, {
    type: 'paragraph',
    data: { hProperties: { className: ['callout-title'] } },
    children: [{ type: 'text', value: title }],
  });
}

/** `==text==` → 带 hName=mark 的 mdast 节点。 */
function splitHighlights(value) {
  const parts = [];
  const pattern = /==([^=\n]+)==/g;
  let cursor = 0;
  let match;

  while ((match = pattern.exec(value)) !== null) {
    if (match.index > cursor) {
      parts.push({ type: 'text', value: value.slice(cursor, match.index) });
    }
    parts.push({
      type: 'strong',
      data: {
        hName: 'mark',
        hProperties: { className: ['obsidian-highlight'] },
      },
      children: [{ type: 'text', value: match[1] }],
    });
    cursor = pattern.lastIndex;
  }

  if (parts.length === 0) return null;
  if (cursor < value.length) {
    parts.push({ type: 'text', value: value.slice(cursor) });
  }
  return parts;
}

/** Sätteri / Astro 使用的插件对象。 */
export const remarkObsidian = {
  name: 'obsidian-callouts-and-highlights',
  blockquote(node, ctx) {
    transformBlockquote(node, ctx);
  },
  link(node, ctx) {
    const url = String(node.url ?? '');
    if (!SOURCE_REFERENCE.test(url)) return;
    const children = Array.isArray(node.children) ? node.children : [];
    ctx.replaceNode(node, [...children, { type: 'text', value: ` (${url})` }]);
  },
  text(node, ctx) {
    if (!node.value || !node.value.includes('==')) return;
    const parts = splitHighlights(node.value);
    if (parts) ctx.replaceNode(node, parts);
  },
};

/**
 * 在标准 unified/remark 管线里可直接使用的工厂：
 * `unified().use(remarkParse).use(remarkObsidianUnified).use(remarkRehype)`。
 */
export function remarkObsidianUnified() {
  return (tree) => transformChildren(tree);
}

function transformChildren(parent) {
  if (!Array.isArray(parent.children)) return;

  for (let index = 0; index < parent.children.length; index += 1) {
    const node = parent.children[index];

    if (node.type === 'blockquote') transformBlockquoteDirect(node);

    if (node.type === 'text' && node.value?.includes('==')) {
      const parts = splitHighlights(node.value);
      if (parts) {
        parent.children.splice(index, 1, ...parts);
        index += parts.length - 1;
        continue;
      }
    }

    if (Array.isArray(node.children)) transformChildren(node);
  }
}

function transformBlockquoteDirect(node) {
  const first = node.children?.[0];
  if (!first || first.type !== 'paragraph' || !first.children?.length) return;
  const leading = first.children[0];
  if (!leading || leading.type !== 'text') return;

  const lines = leading.value.split('\n');
  const match = CALLOUT_LINE.exec(lines[0].trim());
  if (!match) return;

  const type = normalizeType(match[1]);
  const title = match[3].trim() || DEFAULT_TITLES[type] || 'Note';
  const rest = lines.slice(1).join('\n');

  if (rest.trim()) {
    leading.value = rest;
  } else if (first.children.length > 1) {
    first.children.shift();
  } else {
    node.children.shift();
  }

  node.data = { ...(node.data ?? {}), ...calloutData(type) };
  node.children.unshift({
    type: 'paragraph',
    data: { hProperties: { className: ['callout-title'] } },
    children: [{ type: 'text', value: title }],
  });
}
