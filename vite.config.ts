import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/** 页脚的 Rev 用，取不到（比如没有 git 环境）就回落成 dev。 */
function gitRev(): string {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'dev';
  }
}

// 站点部署在用户级 Pages 根路径（https://iopanda.github.io/），因此 base 用 '/'。
// 如果将来换到子路径部署，只需要改这一处。
export default defineConfig({
  base: '/',
  plugins: [react()],
  define: {
    __GIT_SHA__: JSON.stringify(gitRev()),
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
});
