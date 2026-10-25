#!/usr/bin/env node
/**
 * Obsidian 语法插件自测：用站点同一个插件渲染样例 Markdown。
 * 运行：node scripts/test-obsidian-syntax.mjs
 */
import assert from 'node:assert/strict';
import { markdownToHtml } from 'satteri';
import { remarkObsidian } from '../src/lib/remark-obsidian.mjs';
import {
  rehypeCodeBlocks,
  rehypeSourceReferences,
} from '../src/lib/rehype-code-blocks.mjs';

const sample = `# 插件自测

> [!note] 一段说明
> callout 的正文支持 **行内格式**，也支持 ==高亮文字==。

> [!warning]
> 没有标题时使用默认标题。

> [!tip] 小技巧
> - 列表项
> - 第二项

> [!danger] 危险
> 不要在生产环境直接执行。

> [!quote] 引用
> 好的设计是尽可能少的设计。

| 语法 | 结果 |
| --- | --- |
| callout | 块 |
| ==高亮== | mark |

[配置项](skills_config.rs:20-47) 不应生成断链。

\`\`\`js
const answer = 42;
console.log(answer);
\`\`\`
`;

const { html } = markdownToHtml(sample, {
  mdastPlugins: [remarkObsidian],
  hastPlugins: [rehypeCodeBlocks, rehypeSourceReferences],
  features: { gfm: true },
});

const checks = [
  ['callout 容器', /class="callout callout--note"/.test(html)],
  ['callout 标题', /class="callout-title"[\s\S]*一段说明/.test(html)],
  ['warning callout', /class="callout callout--warning"/.test(html)],
  ['tip callout', /class="callout callout--tip"/.test(html)],
  ['danger callout', /class="callout callout--danger"/.test(html)],
  ['quote callout', /class="callout callout--quote"/.test(html)],
  ['callout 正文不再包含标记', !html.includes('[!note]')],
  ['==高亮== 生成 mark', /<mark[^>]*>高亮文字<\/mark>/.test(html)],
  ['表格', /<table[\s>]/.test(html)],
  ['代码块', /<pre[\s>]/.test(html)],
  ['代码块外层容器', /class="code-block"/.test(html)],
  ['代码语言标签', /class="code-lang"/.test(html)],
  ['文件:行号不作为链接', !html.includes('href="skills_config.rs')],
  ['文件:行号内容仍保留', html.includes('skills_config.rs:20-47')],
];

let failed = 0;
for (const [label, ok] of checks) {
  if (!ok) {
    failed += 1;
    console.error(`[FAIL] ${label}`);
  } else {
    console.log(`[PASS] ${label}`);
  }
}

assert.ok(html.length > 0, '渲染结果不能为空');

if (failed > 0) {
  console.error(`\n${failed} 项断言失败，输出片段：\n`);
  console.error(html);
  process.exit(1);
}

console.log('\nObsidian 语法自测全部通过。');
