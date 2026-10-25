/**
 * 本地 rehype 风格的 HAST 插件：给 Shiki 生成的 <pre> 外面套一层圆角容器，
 * 并在右上角加语言标签。Astro 7 的 Sätteri HAST 插件接口与 rehype 一致。
 */

const LANG_LABELS = {
  plaintext: 'text',
  plain: 'text',
  text: 'text',
  shell: 'shell',
  sh: 'shell',
  bash: 'bash',
  zsh: 'zsh',
  js: 'javascript',
  javascript: 'javascript',
  ts: 'typescript',
  typescript: 'typescript',
  py: 'python',
  python: 'python',
  json: 'json',
  yaml: 'yaml',
  yml: 'yaml',
  html: 'html',
  css: 'css',
  sql: 'sql',
  md: 'markdown',
  markdown: 'markdown',
};

function readLanguage(node) {
  const properties = node.properties ?? {};
  const raw =
    properties['data-language'] ??
    properties.dataLanguage ??
    properties.lang ??
    properties['data-lang'] ??
    '';

  if (raw) {
    const value = String(raw).toLowerCase();
    return LANG_LABELS[value] ?? value;
  }

  const classes = Array.isArray(properties.className) ? properties.className : [];
  for (const name of classes) {
    const match = /^(?:language|lang)-(.+)$/.exec(String(name));
    if (match) return LANG_LABELS[match[1]] ?? match[1];
  }

  return 'text';
}

export const rehypeCodeBlocks = {
  name: 'obsidian-code-blocks',
  element: {
    filter: ['pre'],
    visit(node, ctx) {
      const language = readLanguage(node);
      ctx.wrapNode(node, {
        type: 'element',
        tagName: 'div',
        properties: { className: ['code-block'] },
        children: [
          {
            type: 'element',
            tagName: 'span',
            properties: {
              className: ['code-lang'],
              'data-lang': language,
              'aria-hidden': 'true',
            },
            children: [{ type: 'text', value: language }],
          },
        ],
      });
    },
  },
};

/**
 * 笔记里有时把「文件:行号」误写成 Markdown 链接目标。HAST 阶段再兜底一次：
 * 把这类 <a> 变成普通文本，保留可见引用，同时不产生指向不存在文件的 href。
 */
const SOURCE_REFERENCE =
  /^[^/\\\s]+\.(?:rs|py|js|jsx|ts|tsx|go|java|kt|c|cc|cpp|h|hpp|cs|rb|php|swift|sh|bash|zsh|md|toml|ya?ml|json|html|css):\d+(?:-\d+)?$/i;

export const rehypeSourceReferences = {
  name: 'obsidian-source-references',
  element: {
    filter: ['a'],
    visit(node) {
      const href = String(node.properties?.href ?? '');
      if (!SOURCE_REFERENCE.test(href)) return;

      node.tagName = 'span';
      node.properties = { ...(node.properties ?? {}) };
      delete node.properties.href;
      node.children = [...(node.children ?? []), { type: 'text', value: ` (${href})` }];
    },
  },
};
