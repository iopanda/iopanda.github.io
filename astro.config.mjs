import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { remarkObsidian } from './src/lib/remark-obsidian.mjs';
import { rehypeCodeBlocks, rehypeSourceReferences } from './src/lib/rehype-code-blocks.mjs';

/**
 * Markdown 正文里的 <img> 默认没有 loading 属性，又没有引入 remark/rehype 插件；
 * 构建结束后给 AI 专栏的图片补上懒加载，避免 510 篇文章里的长图阻塞首屏。
 */
const lazyAiImages = {
  name: 'iopanda-lazy-ai-images',
  hooks: {
    'astro:build:done': async ({ dir, logger }) => {
      const root = fileURLToPath(dir);
      let count = 0;

      async function walk(directory) {
        const entries = await readdir(directory, { withFileTypes: true });
        for (const entry of entries) {
          const full = path.join(directory, entry.name);
          if (entry.isDirectory()) {
            await walk(full);
          } else if (entry.name.endsWith('.html')) {
            const html = await readFile(full, 'utf8');
            const next = html.replace(/<img\b([^>]*)>/g, (tag, attrs) => {
              let extra = '';
              if (!/\bloading\s*=/.test(attrs)) extra += ' loading="lazy"';
              if (!/\bdecoding\s*=/.test(attrs)) extra += ' decoding="async"';
              if (!extra) return tag;
              count += 1;
              return `<img${attrs}${extra}>`;
            });

            if (next !== html) await writeFile(full, next, 'utf8');
          }
        }
      }

      await walk(path.join(root, 'ai'));

      if (count > 0) {
        logger.info(`added lazy loading to ${count} AI image(s)`);
      }
    },
  },
};

export default defineConfig({
  site: 'https://iopanda.github.io',
  base: '/',
  markdown: {
    processor: satteri({
      mdastPlugins: [remarkObsidian],
      hastPlugins: [rehypeCodeBlocks, rehypeSourceReferences],
    }),
  },
  integrations: [lazyAiImages],
});
