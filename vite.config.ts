import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { parseFrontmatter, estimateReadingMinutes } from './src/content/frontmatter';

/** 页脚的 Rev 用，取不到（比如没有 git 环境）就回落成 dev。 */
function gitRev(): string {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'dev';
  }
}

function walkMarkdown(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkMarkdown(full));
    else if (entry.name.endsWith('.md')) out.push(full);
  }
  return out;
}

/**
 * 构建期把 400 多篇文章的 frontmatter 抽成一份元数据模块。
 * 正文不进来——正文由 bodies.ts 按需动态 import，列表页只付元数据这点体积。
 */
function postsMeta(): Plugin {
  const VIRTUAL = 'virtual:posts-meta';
  const RESOLVED = `\0${VIRTUAL}`;
  const root = path.resolve(import.meta.dirname, 'src/content/posts');

  return {
    name: 'iopanda-posts-meta',
    resolveId(id) {
      return id === VIRTUAL ? RESOLVED : null;
    },
    load(id) {
      if (id !== RESOLVED) return null;

      const entries: string[] = [];
      for (const file of walkMarkdown(root)) {
        this.addWatchFile(file);
        const key = path.relative(root, file).split(path.sep).join('/').replace(/\.md$/, '');
        const raw = fs.readFileSync(file, 'utf8');
        const { data, body } = parseFrontmatter(raw, key);
        entries.push(
          `${JSON.stringify(key)}: {"data":${JSON.stringify(data)},"readingMinutes":${estimateReadingMinutes(body)}}`,
        );
      }

      return `export const postMeta = {${entries.join(',')}};\n`;
    },
  };
}

// 站点部署在用户级 Pages 根路径（https://iopanda.github.io/），因此 base 用 '/'。
// 如果将来换到子路径部署，只需要改这一处。
export default defineConfig({
  base: '/',
  plugins: [react(), postsMeta()],
  define: {
    __GIT_SHA__: JSON.stringify(gitRev()),
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
});
